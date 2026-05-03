// 引入依赖
const express = require('express');
const axios = require('axios');
const cors = require('cors');

// 创建服务器实例
const app = express();
const PORT = 3000; // 后端运行端口，不要改

// 👇 替换成你自己的百度AK/SK（从百度智能云控制台获取）
const BAIDU_AK = "E5S0XFoDnv5nvHTk95Ew8tDc"; 
const BAIDU_SK = "SDOGmNltsFVDtQDKVE4txxMLHiuIa2EZ";

// 中间件配置（解决跨域+接收大音频数据）
app.use(cors()); 
app.use(express.json({ limit: '20mb', strict: false }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// 1. 获取百度Access Token
async function getBaiduAccessToken() {
  try {
    const url = `https://aip.baidubce.com/oauth/2.0/token?grant_type=client_credentials&client_id=${BAIDU_AK}&client_secret=${BAIDU_SK}`;
    const response = await axios.post(url);
    if (!response.data.access_token) {
      throw new Error('Token 获取失败：' + JSON.stringify(response.data));
    }
    console.log('✅ 获取百度 Access Token 成功（前20位）：', response.data.access_token.substring(0, 20) + '...');
    return response.data.access_token;
  } catch (error) {
    console.error('❌ 获取百度 Token 失败：', error.message, error.response?.data || error.stack);
    throw new Error('鉴权失败，请检查 AK/SK 是否正确且未过期');
  }
}

// 2. 语音识别接口（支持方言切换）
app.post('/api/voice/recognize', async (req, res) => {
  try {
    console.log('\n=== 📥 接收到前端语音识别请求 ===');
    const { audioBase64, language } = req.body;

    // 验证音频数据
    if (!audioBase64 || typeof audioBase64 !== 'string' || audioBase64.trim().length === 0) {
      console.warn('⚠️ 音频数据为空或无效');
      return res.status(400).json({ code: -1, msg: '音频数据为空，请重试' });
    }

    // 方言映射表（百度 dev_pid）
    const DEV_PID_MAP = {
      mandarin: 1537,   // 普通话（免费）
      cantonese: 1637,  // 粤语（免费，输出为标准中文）
      // 可扩展：sichuan: 1940, // 四川话
    };

    const dev_pid = DEV_PID_MAP[language] || 1537; // 默认普通话
    const langLabel = language === 'cantonese' ? '粤语' : '普通话';

    console.log(`🗣️ 识别语言：${langLabel} (dev_pid=${dev_pid})`);
    console.log(`📊 音频 Base64 长度：${audioBase64.length}`);

    // 获取百度 Token
    const token = await getBaiduAccessToken();

    // 构造请求 payload（注意：使用 server_api，非 pro_api！）
    const payload = {
      format: 'pcm',
      rate: 16000,
      channel: 1,
      cuid: 'elderly-voice-' + Date.now(),
      dev_pid: dev_pid,
      token: token,
      speech: audioBase64,
      len: Math.max(1, Math.floor(audioBase64.length * 3 / 4)) // Base64 转字节长度估算
    };

    // 调用百度语音识别 API
    console.log('📡 正在调用百度语音识别 API...');
    const recognizeRes = await axios.post('https://vop.baidu.com/server_api', payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000 // 10秒超时
    });

    const resultData = recognizeRes.data;
    console.log('📨 百度 API 返回：', resultData);

    // 处理识别结果
    if (resultData.err_no === 0 && Array.isArray(resultData.result) && resultData.result.length > 0) {
      const recognizedText = resultData.result[0].trim();
      console.log('✅ 识别成功：', recognizedText);
      return res.json({
        code: 0,
        msg: '识别成功',
        result: recognizedText
      });
    } else {
      const errorMsg = resultData.err_msg || '未知错误';
      const errCode = resultData.err_no || -1;
      console.error(`❌ 百度识别失败（错误码 ${errCode}）：${errorMsg}`);
      return res.status(500).json({
        code: -1,
        msg: `语音识别失败：${errorMsg}（错误码：${errCode}）`
      });
    }

  } catch (error) {
    console.error('💥 服务器内部错误：', error.message, error.stack);
    return res.status(500).json({
      code: -1,
      msg: `服务异常：${error.message || '未知错误'}`
    });
  }
});

// 健康检查接口（可选）
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: '语音识别服务运行中' });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`\n✅ 语音识别后端服务启动成功！`);
  console.log(`🌐 监听端口：http://localhost:${PORT}`);
  console.log(`🔍 测试接口：POST http://localhost:${PORT}/api/voice/recognize`);
  console.log(`💡 前端请确保传递 { audioBase64: "...", language: "mandarin" | "cantonese" }\n`);
});