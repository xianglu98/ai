import axios from 'axios';
import { message } from 'antd';

const api = axios.create({
  baseURL: '/api',
  timeout: 30000
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = 'Bearer ' + token;
  return config;
});

api.interceptors.response.use(
  (resp) => {
    const data = resp.data;
    if (data && typeof data === 'object' && 'code' in data) {
      if (data.code === 0) return data;
      message.error(data.message || '操作失败');
      return Promise.reject(new Error(data.message || '操作失败'));
    }
    return data;
  },
  (err) => {
    if (err.response) {
      const { status, data } = err.response;
      if (status === 401) {
        message.error('登录已失效, 请重新登录');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        if (location.pathname !== '/login') location.href = '/login';
      } else {
        message.error(data?.message || `请求失败 (${status})`);
      }
    } else {
      message.error('网络异常: ' + err.message);
    }
    return Promise.reject(err);
  }
);

export default api;
