import { useEffect, useState, useRef, useCallback } from 'react';
import { List, Avatar, Input, Button, message, Modal, Select, Space, Tag, Tooltip, Dropdown, Empty, Spin, Typography, Badge } from 'antd';
import { SendOutlined, SearchOutlined, PlusOutlined, TeamOutlined, LockOutlined, FireOutlined, ExportOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api/index.js';
import { getSocket } from '../socket/index.js';
import { useAuthStore } from '../store/auth.js';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

export default function Chat() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { groupId: routeGroupId } = useParams();
  const { user } = useAuthStore();
  const [groups, setGroups] = useState([]);
  const [activeGroupId, setActiveGroupId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [groupName, setGroupName] = useState('');
  const [activeGroup, setActiveGroup] = useState(null);
  const [typingUsers, setTypingUsers] = useState({});
  const [burnVisible, setBurnVisible] = useState(false);
  const msgEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const loadGroups = useCallback(async () => {
    const r = await api.get('/groups');
    const list = r.data || [];
    setGroups(list);
    if (routeGroupId) setActiveGroupId(Number(routeGroupId));
    else if (list.length && !activeGroupId) setActiveGroupId(list[0].id);
  }, [routeGroupId]);

  const loadMessages = useCallback(async (gid) => {
    setLoadingMsgs(true);
    try {
      const r = await api.get('/messages', { params: { groupId: gid, limit: 50 } });
      setMessages(r.data || []);
      setTimeout(() => msgEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    } finally { setLoadingMsgs(false); }
  }, []);

  const loadGroupDetail = async (gid) => {
    const r = await api.get(`/groups/${gid}`);
    setActiveGroup(r.data);
  };

  useEffect(() => { loadGroups(); }, [loadGroups]);
  useEffect(() => {
    if (activeGroupId) { loadMessages(activeGroupId); loadGroupDetail(activeGroupId); }
  }, [activeGroupId]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onNewMessage = (msg) => {
      if (msg.groupId === activeGroupId) {
        setMessages(prev => prev.some(m => m.id === msg.id) ? prev : [...prev, msg]);
        setTimeout(() => msgEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
        socket.emit('message:read', { msgId: msg.id });
      }
      loadGroups();
    };
    const onRecall = ({ id, groupId }) => {
      if (groupId === activeGroupId) setMessages(prev => prev.map(m => m.id === id ? { ...m, recalled: true, content: t('chat.recalled') } : m));
    };
    const onTyping = ({ groupId, userId, name, isTyping }) => {
      if (groupId === activeGroupId && userId !== user.id) setTypingUsers(prev => ({ ...prev, [userId]: isTyping ? name : null }));
    };
    socket.on('message:new', onNewMessage);
    socket.on('message:recall', onRecall);
    socket.on('typing', onTyping);
    return () => {
      socket.off('message:new', onNewMessage);
      socket.off('message:recall', onRecall);
      socket.off('typing', onTyping);
    };
  }, [activeGroupId, user.id, t]);

  const sendMessage = async () => {
    if (!input.trim() || !activeGroupId) return;
    const content = input.trim();
    setInput('');
    const socket = getSocket();
    const noForward = activeGroup?.noForward;
    const burn = burnVisible;
    if (socket && socket.connected) {
      socket.emit('message:send', { groupId: activeGroupId, type: 'TEXT', content, burnAfterRead: burn, noForward }, (resp) => {
        if (resp.code !== 0) message.error(resp.message);
      });
    } else {
      const r = await api.post('/messages', { groupId: activeGroupId, type: 'TEXT', content, burnAfterRead: burn, noForward });
      if (r.data) setMessages(prev => [...prev, r.data]);
    }
  };

  const onUploadFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeGroupId) return;
    const fd = new FormData();
    fd.append('file', file);
    const hide = message.loading(t('common.loading'), 0);
    try {
      const r = await api.post('/files/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      const asset = r.data;
      const socket = getSocket();
      const payload = { groupId: activeGroupId, type: 'FILE', content: asset.fileName, filePath: asset.filePath, fileName: asset.fileName, fileSize: asset.fileSize, noForward: activeGroup?.noForward };
      if (socket?.connected) {
        socket.emit('message:send', payload, (resp) => { if (resp.code !== 0) message.error(resp.message); });
      } else {
        await api.post('/messages', payload);
      }
    } catch (e) { message.error(t('common.failed')); }
    finally { hide(); e.target.value = ''; }
  };

  const recallMessage = async (msgId) => {
    Modal.confirm({
      title: t('chat.recallConfirm'),
      content: t('chat.recallTip'),
      okText: t('chat.recall'), okButtonProps: { danger: true }, cancelText: t('common.cancel'),
      onOk: async () => {
        await api.post(`/messages/${msgId}/recall`);
        setMessages(prev => prev.map(m => m.id === msgId ? { ...m, recalled: true, content: t('chat.recalled') } : m));
      }
    });
  };

  const onSearch = async () => {
    if (!searchKeyword.trim()) { setSearchResults([]); return; }
    const r = await api.get('/messages/search', { params: { q: searchKeyword } });
    setSearchResults(r.data || []);
  };

  const createGroup = async () => {
    if (!groupName) { message.warning(t('chat.groupNameRequired')); return; }
    const r = await api.post('/groups', { name: groupName, type: 'PROJECT', memberIds: selectedMembers });
    message.success(t('common.success'));
    setCreateOpen(false); setGroupName(''); setSelectedMembers([]);
    loadGroups();
    nav(`/chat/${r.data.id}`);
  };

  const loadAllUsers = async () => {
    const r = await api.get('/users');
    setAllUsers((r.data || []).filter(u => u.id !== user.id));
  };

  const msgMenuItems = (msg) => {
    const items = [];
    const isMine = msg.senderId === user.id;
    const myMember = activeGroup?.members?.find(m => m.userId === user.id);
    const isAdmin = myMember && (myMember.role === 'OWNER' || myMember.role === 'ADMIN');
    const inTime = dayjs().diff(dayjs(msg.createdAt), 'minute') < 2;
    if ((isMine && inTime) || isAdmin) items.push({ key: 'recall', label: t('chat.recall'), onClick: () => recallMessage(msg.id) });
    if (!msg.noForward && !activeGroup?.noForward && msg.type === 'TEXT' && !msg.recalled) {
      items.push({ key: 'copy', label: t('chat.copy'), onClick: () => { navigator.clipboard?.writeText(msg.content); message.success(t('common.success')); } });
    } else if (msg.noForward || activeGroup?.noForward) {
      items.push({ key: 'noforward', label: t('chat.forwardDisabled'), disabled: true });
    }
    return items;
  };

  const renderMessage = (msg) => {
    const mine = msg.senderId === user.id;
    return (
      <Dropdown menu={{ items: msgMenuItems(msg) }} trigger={['contextMenu']} key={msg.id}>
        <div style={{ display: 'flex', flexDirection: mine ? 'row-reverse' : 'row', marginBottom: 12, alignItems: 'flex-start' }}>
          <Avatar src={msg.sender?.avatar} icon={<UserOutlined />} size="small" style={{ margin: mine ? '0 0 0 8px' : '0 8px 0 0' }} />
          <div style={{ maxWidth: '60%' }}>
            <div style={{ textAlign: mine ? 'right' : 'left', fontSize: 12, color: '#999', marginBottom: 2 }}>
              {msg.sender?.name} · {dayjs(msg.createdAt).format('HH:mm')}
              {msg.burnAfterRead && <Tag color="orange" style={{ marginLeft: 6, fontSize: 10 }}><FireOutlined /> {t('chat.burnAfter')}</Tag>}
              {msg.noForward && <Tag color="red" style={{ marginLeft: 4, fontSize: 10 }}><LockOutlined /> {t('chat.noForward')}</Tag>}
            </div>
            <div style={{ padding: '8px 12px', borderRadius: 8, background: mine ? '#1677ff' : 'var(--app-card-bg)', color: mine ? '#fff' : 'var(--app-text)', border: mine ? 'none' : '1px solid var(--app-border)', wordBreak: 'break-all' }}>
              {msg.recalled ? <span style={{ color: '#999', fontStyle: 'italic' }}>{msg.content}</span> :
                msg.type === 'FILE' ? (
                  <a href={msg.filePath} target="_blank" download style={{ color: mine ? '#fff' : '#1677ff' }}>📎 {msg.fileName} ({Math.round((msg.fileSize||0)/1024)}KB)</a>
                ) : msg.content
              }
            </div>
          </div>
        </div>
      </Dropdown>
    );
  };

  const typeColor = { SINGLE: 'default', DEPARTMENT: 'blue', PROJECT: 'green', EXTERNAL: 'purple' };
  const typeLabel = { SINGLE: t('chat.single'), DEPARTMENT: t('chat.dept'), PROJECT: t('chat.project'), EXTERNAL: t('chat.external') };

  return (
    <div className="chat-page">
      <div className="chat-sidebar">
        <div className="chat-sidebar-search">
          <Input prefix={<SearchOutlined />} placeholder={t('chat.searchMessages')} value={searchKeyword} onChange={e => setSearchKeyword(e.target.value)} onPressEnter={() => { setSearchOpen(true); onSearch(); }} allowClear />
          <Button icon={<PlusOutlined />} type="primary" onClick={() => { setCreateOpen(true); loadAllUsers(); }} />
        </div>
        <div style={{ flex: 1, overflow: 'auto' }}>
          <List dataSource={groups} renderItem={g => (
            <List.Item className="chat-group-item" style={{ background: activeGroupId === g.id ? 'rgba(22,119,255,0.12)' : 'transparent' }} onClick={() => { nav(`/chat/${g.id}`); setActiveGroupId(g.id); }}>
              <List.Item.Meta
                avatar={<Badge><Avatar icon={<TeamOutlined />} style={{ background: g.type === 'EXTERNAL' ? '#722ed1' : '#1677ff' }} /></Badge>}
                title={<Space size={4} className="chat-group-title"><span>{g.name}</span><Tag color={typeColor[g.type]} style={{ fontSize: 10 }}>{typeLabel[g.type]}</Tag>{g.noForward && <Tag color="red" style={{ fontSize: 10 }}>{t('chat.noForward')}</Tag>}</Space>}
                description={<span className="chat-group-desc">{g.memberCount} {t('chat.members')} · {dayjs(g.updatedAt).format('MM-DD HH:mm')}</span>}
              />
            </List.Item>
          )} />
        </div>
      </div>

      <div className="chat-main">
        {activeGroup ? (
          <>
            <div className="chat-conversation-header">
              <Space className="chat-conversation-meta">
                <Typography.Text strong>{activeGroup.name}</Typography.Text>
                <Tag color={typeColor[activeGroup.type]}>{typeLabel[activeGroup.type]}</Tag>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>{activeGroup.memberCount} {t('chat.members')}</Typography.Text>
                {activeGroup.noForward && <Tag color="red" icon={<LockOutlined />}>{t('chat.noForward')}</Tag>}
              </Space>
              <Space className="chat-conversation-actions">
                <Tooltip title={t('chat.archived')}><Tag color="green">{t('chat.archived')}</Tag></Tooltip>
                <Button size="small" icon={<SearchOutlined />} onClick={() => { setSearchOpen(true); onSearch(); }}>{t('chat.search')}</Button>
              </Space>
            </div>

            <div className="chat-message-list">
              {loadingMsgs ? <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div> :
                messages.length ? messages.map(renderMessage) : <Empty description={t('chat.noResults')} />
              }
              {Object.values(typingUsers).filter(Boolean).length > 0 && (
                <div style={{ fontSize: 12, color: '#999', textAlign: 'center' }}>{Object.values(typingUsers).filter(Boolean).join(', ')} {t('chat.typing')}</div>
              )}
              <div ref={msgEndRef} />
            </div>

            <div className="chat-composer">
              <div className="chat-composer-toolbar">
                <Tooltip title={t('chat.uploadFile')}><Button icon={<ExportOutlined />} onClick={() => fileInputRef.current?.click()} /></Tooltip>
                <Tooltip title={t('chat.burnAfter')}><Button type={burnVisible ? 'primary' : 'default'} icon={<FireOutlined />} onClick={() => setBurnVisible(!burnVisible)} /></Tooltip>
                <input type="file" ref={fileInputRef} style={{ display: 'none' }} onChange={onUploadFile} />
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('chat.inputTip')}</Typography.Text>
              </div>
              <Input.TextArea
                value={input}
                onChange={e => setInput(e.target.value)}
                onPressEnter={e => { if (!e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                placeholder={t('chat.inputTip')}
                autoSize={{ minRows: 1, maxRows: 4 }}
                onKeyDown={e => { if (e.target.value && getSocket()?.connected) getSocket().emit('typing', { groupId: activeGroupId, isTyping: true }); }}
              />
              <div style={{ textAlign: 'right', marginTop: 8 }}>
                <Button type="primary" icon={<SendOutlined />} onClick={sendMessage} disabled={!input.trim()}>{t('common.send')}</Button>
              </div>
            </div>
          </>
        ) : <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Empty description={t('chat.noSession')} /></div>}
      </div>

      <Modal title={t('chat.messageSearch')} open={searchOpen} onCancel={() => setSearchOpen(false)} footer={null} width={700}>
        <Input.Search placeholder={t('chat.searchPlaceholder')} value={searchKeyword} onChange={e => setSearchKeyword(e.target.value)} onSearch={onSearch} enterButton />
        <List style={{ marginTop: 16 }}
          dataSource={searchResults}
          renderItem={m => (
            <List.Item>
              <List.Item.Meta
                title={<Space><span>{m.sender?.name}</span><Typography.Text type="secondary" style={{fontSize:12}}>{m.group?.name}</Typography.Text><Typography.Text type="secondary" style={{fontSize:12}}>{dayjs(m.createdAt).format('YYYY-MM-DD HH:mm')}</Typography.Text></Space>}
                description={<span style={{ color: m.recalled ? '#999' : '#333' }}>{m.recalled ? t('chat.recalled') : m.content}</span>}
              />
            </List.Item>
          )}
        />
      </Modal>

      <Modal title={t('chat.createSession')} open={createOpen} onOk={createGroup} onCancel={() => setCreateOpen(false)} okText={t('common.create')} width={600}>
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <Input placeholder={t('chat.groupName')} value={groupName} onChange={e => setGroupName(e.target.value)} />
          <Select mode="multiple" placeholder={t('chat.selectMembers')} style={{ width: '100%' }} value={selectedMembers} onChange={setSelectedMembers}
            options={allUsers.map(u => ({ value: u.id, label: `${u.name} (${u.title || u.role})` }))} />
        </Space>
      </Modal>
    </div>
  );
}
