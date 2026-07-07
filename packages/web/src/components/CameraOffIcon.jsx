// 摄像头关闭图标: 直接复用 antd 的 VideoCameraOutlined + 红色斜杠叠加
import React from 'react';
import { VideoCameraOutlined } from '@ant-design/icons';

export default function CameraOffIcon({ style, size, ...rest }) {
  const fontSize = (style?.fontSize) || size || '1em';
  // 斜杠尺寸跟随图标, 按比例缩放
  const px = typeof fontSize === 'number' ? fontSize : parseFloat(fontSize);
  const dim = px ? px * 1.5 : 24;
  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', lineHeight: 0, ...style }} {...rest}>
      <VideoCameraOutlined style={{ fontSize }} />
      <svg
        viewBox="0 0 1024 1024"
        width={dim}
        height={dim}
        style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none' }}
        fill="none"
      >
        <path d="M200 200 L824 824" stroke="#ff4d4f" strokeWidth="96" strokeLinecap="round" />
      </svg>
    </span>
  );
}
