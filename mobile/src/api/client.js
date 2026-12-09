import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Replace with your deployed FastAPI server URL (or LAN IP during local testing)
export const API_BASE_URL = 'http://10.123.155.37:8000/api';
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
