import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Layout, Button, Space, Avatar, Typography, Tag, List, Input, message, Tooltip, Modal } from 'antd';
import { VideoCameraOutlined, AudioOutlined, AudioMutedOutlined, ShareAltOutlined, StopOutlined, MessageOutlined, TeamOutlined, LogoutOutlined } from '@ant-design/icons';
import CameraOffIcon from '../components/CameraOffIcon.jsx';
import { getSocket, connectSocket } from '../socket/index.js';
import api from '../api/index.js';
import { useAuthStore } from '../store/auth.js';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

const { Sider, Content } = Layout;
const ICE_SERVERS = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

export default function MeetingRoom() {
  const { t } = useTranslation();
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuthStore();
  const [meeting, setMeeting] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [localStream, setLocalStream] = useState(null);
  const [muted, setMuted] = useState(false);
  const [videoOn, setVideoOn] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [chatOpen, setChatOpen] = useState(true);
  const [chatList, setChatList] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [remotePeers, setRemotePeers] = useState([]);

  const localVideoRef = useRef(null);
  const screenStreamRef = useRef(null);
  const peerConnectionsRef = useRef({});
  const remoteStreamsRef = useRef({});
  const startTimeRef = useRef(null);

  useEffect(() => { joinMeeting(); return () => leaveMeeting(); }, [id]);
  useEffect(() => {
    if (localStream && localVideoRef.current && videoOn) localVideoRef.current.srcObject = localStream;
  }, [localStream, videoOn]);

  const joinMeeting = async () => {
    try {
      const r = await api.post(`/meetings/${id}/join`);
      const m = r.data;
      const detail = await api.get(`/meetings/${id}`);
      setMeeting(detail.data);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: detail.data.enableVideo });
      setLocalStream(stream);
      startTimeRef.current = Date.now();
      const token = localStorage.getItem('token');
      let socket = getSocket();
      if (!socket || !socket.connected) {
        socket = connectSocket(token);
        await new Promise((resolve) => {
          if (socket.connected) return resolve();
          const t2 = setTimeout(() => resolve(), 3000);
          socket.once('connect', () => { clearTimeout(t2); resolve(); });
        });
      }
      socket.emit('meeting:join', { meetingId: id });
      message.success(`${t('meeting.joined')}: ${m.topic}`);
    } catch (e) {
      message.error(`${t('common.failed')}: ${e.response?.data?.message || e.message}`);
      nav('/meetings');
    }
  };

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onPeers = (data) => {
      setParticipants(data.peers);
      data.peers.forEach(async (peer) => { await createOffer(peer); });
    };
    const onSignal = async (data) => { await handleSignal(data); };
    const onUserLeft = ({ peerId }) => {
      setParticipants(prev => prev.filter(p => p.peerId !== peerId));
      setRemotePeers(prev => prev.filter(p => p.peerId !== peerId));
      const pc = peerConnectionsRef.current[peerId];
      if (pc) { pc.close(); delete peerConnectionsRef.current[peerId]; }
    };
    socket.on('meeting:peers', onPeers);
    socket.on('meeting:signal', onSignal);
    socket.on('meeting:user-left', onUserLeft);
    return () => {
      socket.off('meeting:peers', onPeers);
      socket.off('meeting:signal', onSignal);
      socket.off('meeting:user-left', onUserLeft);
    };
  }, [id]);

  const createOffer = async (peer) => {
    if (!localStream) return;
    if (peerConnectionsRef.current[peer.peerId]) return;
    const pc = createPeerConnection(peer);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    getSocket().emit('meeting:signal', { toPeerId: peer.peerId, signal: { type: 'offer', sdp: offer } });
  };

  const createPeerConnection = (peer) => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    localStream.getTracks().forEach(t => pc.addTrack(t, localStream));
    pc.onicecandidate = (e) => {
      if (e.candidate) getSocket().emit('meeting:signal', { toPeerId: peer.peerId, signal: { type: 'ice', candidate: e.candidate } });
    };
    const remoteStream = new MediaStream();
    remoteStreamsRef.current[peer.peerId] = remoteStream;
    pc.ontrack = (e) => {
      e.streams[0].getTracks().forEach(t => remoteStream.addTrack(t));
      setRemotePeers(prev => {
        const exists = prev.find(p => p.peerId === peer.peerId);
        if (exists) return prev.map(p => p.peerId === peer.peerId ? { ...p, stream: remoteStream } : p);
        return [...prev, { peerId: peer.peerId, userId: peer.userId, name: peer.name, stream: remoteStream }];
      });
    };
    peerConnectionsRef.current[peer.peerId] = pc;
    return pc;
  };

  const handleSignal = async (data) => {
    const { fromPeerId, fromUserId, fromName, signal } = data;
    let pc = peerConnectionsRef.current[fromPeerId];
    if (signal.type === 'offer') {
      if (!pc) {
        const peer = { peerId: fromPeerId, userId: fromUserId, name: fromName };
        pc = createPeerConnection(peer);
        setParticipants(prev => prev.some(p => p.peerId === fromPeerId) ? prev : [...prev, peer]);
      }
      await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      getSocket().emit('meeting:signal', { toPeerId: fromPeerId, signal: { type: 'answer', sdp: answer } });
    } else if (signal.type === 'answer') {
      if (pc) await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
    } else if (signal.type === 'ice') {
      try { await pc?.addIceCandidate(new RTCIceCandidate(signal.candidate)); } catch {}
    }
  };

  const toggleMute = () => {
    const next = !muted;
    localStream?.getAudioTracks().forEach(t => t.enabled = !next);
    setMuted(next);
  };
  const toggleVideo = () => {
    const next = !videoOn;
    localStream?.getVideoTracks().forEach(t => t.enabled = next);
    setVideoOn(next);
  };
  const toggleShare = async () => {
    if (sharing) {
      screenStreamRef.current?.getTracks().forEach(t => t.stop());
      screenStreamRef.current = null;
      setSharing(false);
      const cam = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      replaceTrackForAll(cam.getVideoTracks()[0]);
      setLocalStream(prev => {
        prev?.getVideoTracks().forEach(t => t.stop());
        const newStream = new MediaStream([cam.getVideoTracks()[0], ...prev.getAudioTracks()]);
        if (localVideoRef.current) localVideoRef.current.srcObject = newStream;
        return newStream;
      });
    } else {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = screen;
      setSharing(true);
      replaceTrackForAll(screen.getVideoTracks()[0]);
      setLocalStream(prev => {
        const newStream = new MediaStream([screen.getVideoTracks()[0], ...prev.getAudioTracks()]);
        if (localVideoRef.current) localVideoRef.current.srcObject = newStream;
        return newStream;
      });
      screen.getVideoTracks()[0].onended = () => toggleShare();
    }
  };
  const replaceTrackForAll = (newTrack) => {
    Object.values(peerConnectionsRef.current).forEach(pc => {
      const sender = pc.getSenders().find(s => s.track?.kind === 'video');
      if (sender) sender.replaceTrack(newTrack);
    });
  };

  const sendChat = () => {
    if (!chatInput.trim()) return;
    const msg = { from: user.name, content: chatInput, time: dayjs().format('HH:mm') };
    setChatList(prev => [...prev, msg]);
    setChatInput('');
  };

  const leaveMeeting = async () => {
    try {
      const socket = getSocket();
      socket?.emit('meeting:leave', { meetingId: id });
      localStream?.getTracks().forEach(t => t.stop());
      screenStreamRef.current?.getTracks().forEach(t => t.stop());
      Object.values(peerConnectionsRef.current).forEach(pc => pc.close());
      peerConnectionsRef.current = {};
      await api.post(`/meetings/${id}/leave`);
    } catch {}
  };

  const onLeave = async () => { await leaveMeeting(); nav('/meetings'); };
  const endMeeting = async () => {
    Modal.confirm({
      title: t('meeting.endConfirm'), content: t('meeting.endTip'), okText: t('meeting.end'), okButtonProps: { danger: true }, cancelText: t('common.cancel'),
      onOk: async () => { await api.post(`/meetings/${id}/end`); await leaveMeeting(); nav('/meetings'); }
    });
  };

  useEffect(() => {
    const t2 = setInterval(() => { if (startTimeRef.current) setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000)); }, 1000);
    return () => clearInterval(t2);
  }, []);

  const fmt = (s) => `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
  const isOwner = meeting?.ownerId === user.id;

  return (
    <Layout style={{ height: 'calc(100vh - 64px)', background: 'var(--app-content-bg)' }}>
      <Content style={{ display: 'flex', flexDirection: 'column', padding: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 8px 12px' }}>
          <Space>
            <Typography.Text style={{ color: 'var(--app-text)' }} strong>{meeting?.topic}</Typography.Text>
            <Tag color="red">{t('meeting.live')}</Tag>
            <Typography.Text style={{ color: 'var(--app-text-secondary)' }}>{fmt(elapsed)}</Typography.Text>
            <Typography.Text style={{ color: 'var(--app-text-secondary)', fontSize: 12 }}>{t('meeting.meetingNo')} {meeting?.meetingNo}</Typography.Text>
          </Space>
          <Space>
            <Tag color="blue">{participants.length + 1} {t('meeting.participants')}</Tag>
            {meeting?.recordingEnabled && <Tag color="orange">{t('meeting.recordingLabel')}</Tag>}
          </Space>
        </div>

        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: `repeat(${Math.min(Math.ceil((remotePeers.length + 1) / 2), 3)}, 1fr)`, gridAutoRows: '1fr', gap: 8, overflow: 'auto' }}>
          <div style={{ background: 'var(--app-card-bg)', borderRadius: 8, position: 'relative', overflow: 'hidden', minHeight: 120, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {videoOn ? (
              <video ref={localVideoRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--app-text-secondary)', height: '100%' }}>
                <CameraOffIcon style={{ fontSize: 40, opacity: 0.5 }} />
                <span style={{ fontSize: 12, marginTop: 8 }}>{t('meeting.cameraOff')}</span>
              </div>
            )}
            <div style={{ position: 'absolute', bottom: 4, left: 8, color: '#fff', fontSize: 12, background: 'rgba(0,0,0,0.5)', padding: '2px 6px', borderRadius: 4 }}>
              {user.name} ({t('meeting.me')}) {muted && '🔇'}
            </div>
          </div>
          {remotePeers.map(p => <RemoteVideo key={p.peerId} peer={p} />)}
        </div>

        <div style={{ background: 'var(--app-card-bg)', borderRadius: 8, padding: 12, marginTop: 12, display: 'flex', justifyContent: 'center', gap: 16, alignItems: 'center', border: '1px solid var(--app-border)' }}>
          <Tooltip title={muted ? t('meeting.unmute') : t('meeting.mute')}>
            <Button shape="circle" size="large" type={muted ? 'primary' : 'default'} icon={muted ? <AudioMutedOutlined /> : <AudioOutlined />} onClick={toggleMute} />
          </Tooltip>
          <Tooltip title={videoOn ? t('meeting.cameraOff') : t('meeting.cameraOn')}>
            <Button shape="circle" size="large" type={videoOn ? 'primary' : 'default'} icon={videoOn ? <VideoCameraOutlined /> : <CameraOffIcon />} onClick={toggleVideo} />
          </Tooltip>
          <Tooltip title={sharing ? t('meeting.stopShare') : t('meeting.shareScreen')}>
            <Button shape="circle" size="large" danger={sharing} icon={sharing ? <StopOutlined /> : <ShareAltOutlined />} onClick={toggleShare} />
          </Tooltip>
          <Tooltip title={t('meeting.chat')}>
            <Button shape="circle" size="large" icon={<MessageOutlined />} onClick={() => setChatOpen(!chatOpen)} />
          </Tooltip>
          <Tooltip title={t('meeting.leave')}>
            <Button shape="circle" size="large" danger icon={<LogoutOutlined />} onClick={onLeave} />
          </Tooltip>
          {isOwner && <Button danger icon={<StopOutlined />} onClick={endMeeting}>{t('meeting.endMeeting')}</Button>}
        </div>
      </Content>

      {chatOpen && (
        <Sider width={300} theme="light" style={{ background: 'var(--app-sider-bg)' }}>
          <div style={{ padding: 12, borderBottom: '1px solid var(--app-border)' }}>
            <Typography.Text strong><TeamOutlined /> {t('meeting.participantsList')} ({participants.length + 1})</Typography.Text>
          </div>
          <List size="small" dataSource={[{ name: user.name + ` (${t('meeting.me')})`, id: user.id }, ...participants]} renderItem={p => (
            <List.Item style={{ padding: '6px 12px' }}>
              <Space><Avatar size="small" icon={<VideoCameraOutlined />} /> <span style={{fontSize:13}}>{p.name}</span></Space>
            </List.Item>
          )} />
          <div style={{ padding: 12, borderTop: '1px solid var(--app-border)', borderBottom: '1px solid var(--app-border)' }}>
            <Typography.Text strong><MessageOutlined /> {t('meeting.chatTitle')}</Typography.Text>
          </div>
          <div style={{ height: 200, overflow: 'auto', padding: 12 }}>
            {chatList.map((m, i) => (
              <div key={i} style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 12, color: 'var(--app-text-secondary)' }}>{m.from} · {m.time}</div>
                <div style={{ fontSize: 13, color: 'var(--app-text)' }}>{m.content}</div>
              </div>
            ))}
            {!chatList.length && <Typography.Text type="secondary" style={{fontSize:12}}>{t('meeting.noMessages')}</Typography.Text>}
          </div>
          <div style={{ padding: 12, borderTop: '1px solid var(--app-border)' }}>
            <Input.Search placeholder={t('common.send')} value={chatInput} onChange={e => setChatInput(e.target.value)} onSearch={sendChat} enterButton={t('common.send')} />
          </div>
        </Sider>
      )}
    </Layout>
  );
}

function RemoteVideo({ peer }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current && peer.stream) ref.current.srcObject = peer.stream; }, [peer.stream]);
  return (
    <div style={{ background: 'var(--app-card-bg)', borderRadius: 8, position: 'relative', overflow: 'hidden', minHeight: 120 }}>
      <video ref={ref} autoPlay playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      <div style={{ position: 'absolute', bottom: 4, left: 8, color: '#fff', fontSize: 12, background: 'rgba(0,0,0,0.5)', padding: '2px 6px', borderRadius: 4 }}>{peer.name}</div>
    </div>
  );
}
