import { useEffect, useState, useRef } from 'react';
import { Modal, Button, Space, Avatar, Typography, Tag, message } from 'antd';
import { PhoneOutlined, PhoneOutlined as HangupIcon, VideoCameraOutlined, AudioOutlined } from '@ant-design/icons';
import { callManager } from '../webrtc/callManager.js';
import { getSocket } from '../socket/index.js';
import api from '../api/index.js';
import { useAuthStore } from '../store/auth.js';

export default function CallWidget() {
  const [incoming, setIncoming] = useState(null); // {callId, caller, type}
  const [callState, setCallState] = useState('idle'); // idle/calling/connected/ended
  const [remoteStream, setRemoteStream] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);
  const [videoOn, setVideoOn] = useState(false);
  const localVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const { user } = useAuthStore();
  const timerRef = useRef(null);

  useEffect(() => {
    callManager.onStateChange = (s) => {
      setCallState(s);
      if (s === 'connected') {
        callManager.markCallStart();
        timerRef.current = setInterval(() => {
          setElapsed(Math.floor((Date.now() - callManager._callStartTime) / 1000));
        }, 1000);
      } else if (s === 'ended' || s === 'idle') {
        clearInterval(timerRef.current);
        setElapsed(0);
        setIncoming(null);
        setTimeout(() => setCallState('idle'), 1500);
      }
    };
    callManager.onRemoteStream = (stream) => {
      setRemoteStream(stream);
    };
    callManager.onIncoming = (data) => {
      setIncoming(data);
    };
  }, []);

  // 监听 socket 事件 (等 socket 就绪后绑定, 避免挂载早于连接导致监听丢失)
  useEffect(() => {
    let socket = getSocket();
    let bound = false;
    let timer = null;

    const onIncoming = (data) => {
      setIncoming(data);
    };
    const onSignal = async (data) => {
      // 被叫方处理主叫的 offer
      if (data.signal?.type === 'offer' && callManager.status === 'idle') {
        // 自动准备: 等待用户接听后再处理
        callManager._pendingSignal = data;
      } else {
        await callManager.handleIncomingSignal(data.fromUserId, data.signal);
      }
    };
    const onAnswered = () => {
      // 主叫收到被叫接听通知. offer 已在发起呼叫时发出, 连接由 rtc:signal(answer) 驱动.
    };
    const onRejected = () => {
      message.info('对方拒接');
      callManager.cleanup();
      callManager.setState('idle');
      setIncoming(null);
    };
    const onHangup = () => {
      callManager.endCall();
    };
    const onCancel = () => {
      setIncoming(null);
    };

    const bind = (s) => {
      if (bound) return;
      s.on('call:incoming', onIncoming);
      s.on('rtc:signal', onSignal);
      s.on('call:answered', onAnswered);
      s.on('call:rejected', onRejected);
      s.on('call:hangup', onHangup);
      s.on('call:cancel', onCancel);
      bound = true;
    };

    if (socket && socket.connected) {
      bind(socket);
    } else {
      // 轮询等待 socket 就绪
      timer = setInterval(() => {
        socket = getSocket();
        if (socket && socket.connected) {
          clearInterval(timer);
          timer = null;
          bind(socket);
        }
      }, 300);
    }

    return () => {
      if (timer) clearInterval(timer);
      const s = getSocket();
      if (s && bound) {
        s.off('call:incoming', onIncoming);
        s.off('rtc:signal', onSignal);
        s.off('call:answered', onAnswered);
        s.off('call:rejected', onRejected);
        s.off('call:hangup', onHangup);
        s.off('call:cancel', onCancel);
      }
    };
  }, []);

  // 绑定流到 video/audio 元素
  useEffect(() => {
    if (callManager.localStream && localVideoRef.current) {
      localVideoRef.current.srcObject = callManager.localStream;
    }
  }, [callState, callManager.localStream]);

  useEffect(() => {
    if (remoteStream) {
      if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remoteStream;
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  // 来电弹窗: 接听
  const acceptCall = async () => {
    if (!incoming) return;
    try {
      // 标记已接听, 后续 rtc:signal 直接处理 (不再缓存)
      callManager.status = 'calling';
      callManager.callId = incoming.callId;
      // 调用接听 API (后端通知主叫 call:answered)
      await api.post(`/calls/${incoming.callId}/answer`);
      // 处理缓存的 offer: 建立连接并回复 answer
      if (callManager._pendingSignal) {
        await callManager.handleIncomingSignal(callManager._pendingSignal.fromUserId, callManager._pendingSignal.signal);
        callManager._pendingSignal = null;
      }
      setIncoming(null);
    } catch (e) {
      message.error('接听失败');
      callManager.status = 'idle';
    }
  };

  const rejectCall = async () => {
    if (!incoming) return;
    await api.post(`/calls/${incoming.callId}/reject`);
    callManager.rejectCall();
    setIncoming(null);
  };

  // 主动挂断
  const hangup = async () => {
    if (callManager.callId) {
      await api.post(`/calls/${callManager.callId}/hangup`).catch(() => {});
    }
    await callManager.endCall();
  };

  const toggleMute = () => {
    const newMuted = !muted;
    callManager.localStream?.getAudioTracks().forEach(t => t.enabled = !newMuted);
    setMuted(newMuted);
  };

  const toggleVideo = () => {
    const newOn = !videoOn;
    callManager.localStream?.getVideoTracks().forEach(t => t.enabled = newOn);
    setVideoOn(newOn);
  };

  const formatTime = (s) => {
    const m = String(Math.floor(s / 60)).padStart(2, '0');
    const sec = String(s % 60).padStart(2, '0');
    return `${m}:${sec}`;
  };

  return (
    <>
      {/* 来电弹窗 */}
      <Modal
        open={!!incoming}
        footer={null}
        closable={false}
        width={360}
        centered
        styles={{ body: { textAlign: 'center', padding: 24 } }}
      >
        {incoming && (
          <>
            <Avatar size={72} icon={<PhoneOutlined />} style={{ background: '#1677ff', marginBottom: 16 }} />
            <Typography.Title level={4} style={{ marginBottom: 4 }}>{incoming.caller.name}</Typography.Title>
            <Typography.Text type="secondary">{incoming.caller.phone || '外部来电'}</Typography.Text>
            <div style={{ marginTop: 8 }}>
              <Tag color={incoming.type === 'INBOUND' ? 'orange' : 'blue'}>
                {incoming.type === 'INBOUND' ? '外部来电' : '内部呼叫'}
              </Tag>
            </div>
            <Typography.Paragraph type="secondary" style={{ marginTop: 16, fontSize: 13 }}>
              正在邀请您加入通话...
            </Typography.Paragraph>
            <Space size="large" style={{ marginTop: 16 }}>
              <Button shape="circle" size="large" danger icon={<HangupIcon rotate={135} />} onClick={rejectCall} />
              <Button shape="circle" size="large" type="primary" icon={<PhoneOutlined />} onClick={acceptCall} />
            </Space>
          </>
        )}
      </Modal>

      {/* 通话中浮窗 */}
      <Modal
        open={callState === 'calling' || callState === 'connected'}
        footer={null}
        closable={false}
        width={420}
        centered
        styles={{ body: { padding: 20 } }}
      >
        <div style={{ textAlign: 'center' }}>
          <Avatar size={64} icon={<PhoneOutlined />} style={{ background: '#1677ff', marginBottom: 12 }} />
          <Typography.Title level={5} style={{ marginBottom: 4 }}>
            {callState === 'connected' ? '通话中' : '正在呼叫...'}
          </Typography.Title>
          {callState === 'connected' && (
            <Typography.Text type="secondary" style={{ fontSize: 20, fontFamily: 'monospace' }}>{formatTime(elapsed)}</Typography.Text>
          )}
          <audio ref={remoteAudioRef} autoPlay style={{ display: 'none' }} />
          <video ref={remoteVideoRef} autoPlay playsInline style={{ width: '100%', maxHeight: 200, marginTop: 12, display: videoOn ? 'block' : 'none', background: '#000' }} />
          <video ref={localVideoRef} autoPlay playsInline muted style={{ width: 100, position: 'absolute', bottom: 20, right: 20, display: videoOn ? 'block' : 'none', borderRadius: 8 }} />
          <Typography.Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 8 }}>
            <Tag color="green" style={{ fontSize: 10 }}>全程录音</Tag>
          </Typography.Text>
          <Space size="middle" style={{ marginTop: 20 }}>
            <Button shape="circle" size="large" type={muted ? 'primary' : 'default'} icon={<AudioOutlined />} onClick={toggleMute} />
            <Button shape="circle" size="large" type={videoOn ? 'primary' : 'default'} icon={<VideoCameraOutlined />} onClick={toggleVideo} />
            <Button shape="circle" size="large" danger icon={<HangupIcon rotate={135} />} onClick={hangup} />
          </Space>
        </div>
      </Modal>
    </>
  );
}
