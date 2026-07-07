import { getSocket } from '../socket/index.js';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

// 单例通话管理器: 处理点对点音视频通话
class CallManager {
  constructor() {
    this.localStream = null;
    this.peerConnection = null;
    this.remoteStream = null;
    this.callId = null;
    this.partnerId = null;
    this.callType = 'audio'; // audio / video
    this.status = 'idle'; // idle / ringing / calling / connected / ended
    this.mediaRecorder = null;
    this.recordChunks = [];
    this.onStateChange = null;
    this.onIncoming = null;
    this.onRemoteStream = null;
    this.recordingEnabled = true;
  }

  setState(s) {
    this.status = s;
    this.onStateChange?.(s);
  }

  async getLocalMedia(withVideo = false) {
    const constraints = { audio: true, video: withVideo };
    this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
    this.callType = withVideo ? 'video' : 'audio';
    return this.localStream;
  }

  // 主叫: 发起呼叫
  async startCall(callId, partnerId, withVideo = false) {
    this.callId = callId;
    this.partnerId = partnerId;
    await this.getLocalMedia(withVideo);
    this.setState('calling');
    this.createPeerConnection();
    // 主叫创建 offer
    const offer = await this.peerConnection.createOffer();
    await this.peerConnection.setLocalDescription(offer);
    this.sendSignal(partnerId, { type: 'offer', sdp: offer, withVideo });
  }

  // 被叫: 收到 offer 后建立连接并回复 answer
  async handleIncomingSignal(fromUserId, signal) {
    if (signal.type === 'offer') {
      this.partnerId = fromUserId;
      await this.getLocalMedia(!!signal.withVideo);
      this.createPeerConnection();
      await this.peerConnection.setRemoteDescription(new RTCSessionDescription(signal.sdp));
      const answer = await this.peerConnection.createAnswer();
      await this.peerConnection.setLocalDescription(answer);
      this.sendSignal(fromUserId, { type: 'answer', sdp: answer });
    } else if (signal.type === 'answer') {
      await this.peerConnection?.setRemoteDescription(new RTCSessionDescription(signal.sdp));
    } else if (signal.type === 'ice') {
      try {
        await this.peerConnection?.addIceCandidate(new RTCIceCandidate(signal.candidate));
      } catch (e) { /* ignore */ }
    }
  }

  createPeerConnection() {
    this.peerConnection = new RTCPeerConnection(ICE_SERVERS);
    // 添加本地轨道
    this.localStream.getTracks().forEach(t => this.peerConnection.addTrack(t, this.localStream));
    // ICE 候选
    this.peerConnection.onicecandidate = (e) => {
      if (e.candidate) {
        this.sendSignal(this.partnerId, { type: 'ice', candidate: e.candidate });
      }
    };
    // 远端流
    this.remoteStream = new MediaStream();
    this.peerConnection.ontrack = (e) => {
      e.streams[0].getTracks().forEach(t => this.remoteStream.addTrack(t));
      this.onRemoteStream?.(this.remoteStream);
    };
    // 连接状态
    this.peerConnection.onconnectionstatechange = () => {
      const st = this.peerConnection.connectionState;
      if (st === 'connected') {
        this.setState('connected');
        this.startRecording();
      } else if (st === 'disconnected' || st === 'failed' || st === 'closed') {
        this.endCall();
      }
    };
  }

  sendSignal(toUserId, signal) {
    const socket = getSocket();
    if (socket?.connected) {
      socket.emit('rtc:signal', { toUserId, signal, callId: this.callId });
    }
  }

  // 开始录音 (混合本地+远端)
  startRecording() {
    if (!this.recordingEnabled || !this.localStream) return;
    try {
      this.recordChunks = [];
      const mixed = new MediaStream();
      this.localStream.getAudioTracks().forEach(t => mixed.addTrack(t));
      this.remoteStream?.getAudioTracks().forEach(t => mixed.addTrack(t));
      this.mediaRecorder = new MediaRecorder(mixed, { mimeType: 'audio/webm' });
      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) this.recordChunks.push(e.data);
      };
      this.mediaRecorder.start();
    } catch (e) {
      console.warn('[call] recording failed', e.message);
    }
  }

  // 结束通话, 上传录音
  async endCall() {
    if (this.status === 'ended') return;
    this.setState('ended');
    try {
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        await new Promise((resolve) => {
          this.mediaRecorder.onstop = resolve;
          this.mediaRecorder.stop();
        });
      }
    } catch {}
    // 上传录音
    if (this.recordChunks.length && this.callId) {
      try {
        const blob = new Blob(this.recordChunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onload = async () => {
          const base64 = reader.result;
          const duration = Math.floor((Date.now() - this._callStartTime) / 1000);
          await fetch('/api/calls/' + this.callId + '/recording', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer ' + localStorage.getItem('token')
            },
            body: JSON.stringify({ audioBase64: base64, duration })
          });
        };
        reader.readAsDataURL(blob);
      } catch (e) { console.warn('[call] upload recording failed', e); }
    }
    this.cleanup();
  }

  cleanup() {
    this.localStream?.getTracks().forEach(t => t.stop());
    this.peerConnection?.close();
    this.localStream = null;
    this.peerConnection = null;
    this.remoteStream = null;
    this.mediaRecorder = null;
    this.recordChunks = [];
  }

  rejectCall() {
    const socket = getSocket();
    socket?.emit('call:cancel', { toUserId: this.partnerId, callId: this.callId });
    this.cleanup();
    this.setState('idle');
  }

  // 通话计时起点
  markCallStart() {
    this._callStartTime = Date.now();
  }
}

export const callManager = new CallManager();
