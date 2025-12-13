// 音乐处理相关功能

// 全局变量
let mediaRecorder;
let audioChunks = [];
let audioBlob;
let audioElement = new Audio();
let isRecording = false;
let isPlaying = false;
let timerInterval;
let startTime = 0;

// 麦克风测试相关变量
let micTestStream;
let audioContext;
let analyser;
let dataArray;
let source;
let isMicTesting = false;
let micTestInterval;

// 初始化页面
document.addEventListener('DOMContentLoaded', function() {
    // 初始化UI元素
    const recordBtn = document.getElementById('recordBtn');
    const stopBtn = document.getElementById('stopBtn');
    const playBtn = document.getElementById('playBtn');
    const saveBtn = document.getElementById('saveBtn');
    const deleteBtn = document.getElementById('deleteBtn');
    const pitchSlider = document.getElementById('pitchSlider');
    const pitchValue = document.getElementById('pitchValue');
    
    // 添加事件监听器
    recordBtn.addEventListener('click', toggleRecording);
    stopBtn.addEventListener('click', stopAudio);
    playBtn.addEventListener('click', togglePlayback);
    saveBtn.addEventListener('click', saveRecording);
    deleteBtn.addEventListener('click', deleteRecording);
    pitchSlider.addEventListener('input', updatePitch);
    
    // 添加麦克风测试按钮事件监听器
    const testMicBtn = document.getElementById('testMicBtn');
    testMicBtn.addEventListener('click', toggleMicTest);
    
    // 初始化音高值显示
    updatePitch();
    
    // 初始化计时器
    resetTimer();
    
    // 页面加载时强制请求麦克风权限
    requestMicPermission();
});

// 更新音高显示
function updatePitch() {
    const pitchSlider = document.getElementById('pitchSlider');
    const pitchValue = document.getElementById('pitchValue');
    if (pitchSlider && pitchValue) {
        pitchValue.textContent = pitchSlider.value;
    }
}

// 重置计时器
function resetTimer() {
    document.getElementById('timer').textContent = '0:00';
}

// 强制请求麦克风权限
async function requestMicPermission() {
    try {
        // 尝试获取麦克风权限
        await navigator.mediaDevices.getUserMedia({ audio: true });
        console.log('麦克风权限已授予');
    } catch (error) {
        console.error('麦克风权限请求失败:', error);
        
        // 权限请求失败，显示提示信息和重试按钮
        showMicPermissionAlert();
    }
}

// 显示麦克风权限提示
function showMicPermissionAlert() {
    // 创建提示框元素
    const alertContainer = document.createElement('div');
    alertContainer.id = 'micPermissionAlert';
    alertContainer.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background-color: rgba(255, 255, 255, 0.95);
        border: 2px solid #ff6347;
        border-radius: 10px;
        padding: 20px;
        z-index: 1000;
        text-align: center;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        max-width: 300px;
    `;
    
    // 创建提示文本
    const alertText = document.createElement('p');
    alertText.textContent = '需要麦克风权限才能使用录音功能，请授予权限。';
    alertText.style.cssText = `
        margin-bottom: 20px;
        font-size: 16px;
        color: #333;
    `;
    
    // 创建重试按钮
    const retryBtn = document.createElement('button');
    retryBtn.textContent = '重试';
    retryBtn.style.cssText = `
        background-color: #ff6347;
        color: white;
        border: none;
        border-radius: 5px;
        padding: 10px 20px;
        font-size: 16px;
        cursor: pointer;
        margin-right: 10px;
    `;
    
    // 创建关闭按钮
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '关闭';
    closeBtn.style.cssText = `
        background-color: #666;
        color: white;
        border: none;
        border-radius: 5px;
        padding: 10px 20px;
        font-size: 16px;
        cursor: pointer;
    `;
    
    // 添加事件监听器
    retryBtn.addEventListener('click', async () => {
        try {
            await navigator.mediaDevices.getUserMedia({ audio: true });
            alertContainer.remove();
            console.log('麦克风权限已授予');
        } catch (error) {
            console.error('麦克风权限请求再次失败:', error);
            alert('仍然无法获取麦克风权限，请检查浏览器设置。');
        }
    });
    
    closeBtn.addEventListener('click', () => {
        alertContainer.remove();
    });
    
    // 组装提示框
    alertContainer.appendChild(alertText);
    alertContainer.appendChild(retryBtn);
    alertContainer.appendChild(closeBtn);
    
    // 添加到页面
    document.body.appendChild(alertContainer);
}

// 开始/停止录音
async function toggleRecording() {
    const recordBtn = document.getElementById('recordBtn');
    const playBtn = document.getElementById('playBtn');
    const stopBtn = document.getElementById('stopBtn');
    
    if (!isRecording) {
        try {
            // 请求麦克风权限
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            // 创建媒体记录器，指定最佳音质设置
            const options = {
                audioBitsPerSecond: 128000, // 128kbps比特率
                mimeType: 'audio/webm;codecs=opus' // 使用Opus编码，提供更好的音质
            };
            
            mediaRecorder = new MediaRecorder(stream, options);
            audioChunks = [];
            
            // 记录数据可用事件
            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunks.push(event.data);
                }
            };
            
            // 记录停止事件
            mediaRecorder.onstop = async () => {
                // 创建原始Blob
                const originalBlob = new Blob(audioChunks, { type: options.mimeType });
                
                try {
                    // 使用AudioContext转换为WAV格式，确保音质
                    audioBlob = await convertToWav(originalBlob);
                } catch (error) {
                    console.error('转换为WAV失败，使用原始格式:', error);
                    audioBlob = originalBlob;
                }
                
                audioElement.src = URL.createObjectURL(audioBlob);
                playBtn.disabled = false;
                stopBtn.disabled = true;
                recordBtn.textContent = '录音';
                recordBtn.style.backgroundColor = '#ff6347';
                stopTimer();
            };
            
            // 开始录音
            mediaRecorder.start();
            isRecording = true;
            recordBtn.textContent = '录音中';
            recordBtn.style.backgroundColor = '#dc143c';
            stopBtn.disabled = false;
            playBtn.disabled = true;
            startTimer();
            
        } catch (error) {
            console.error('录音权限请求失败:', error);
            alert('无法访问麦克风，请检查权限设置');
        }
    } else {
        // 停止录音
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
        }
        isRecording = false;
    }
}

// 播放/暂停音频
function togglePlayback() {
    if (!isPlaying) {
        // 开始播放
        audioElement.play();
        isPlaying = true;
        document.getElementById('playBtn').textContent = '暂停';
        document.getElementById('stopBtn').disabled = false;
        startTimer();
        
        // 播放结束事件
        audioElement.onended = () => {
            isPlaying = false;
            document.getElementById('playBtn').textContent = '播放';
            document.getElementById('stopBtn').disabled = true;
            stopTimer();
        };
    } else {
        // 暂停播放
        audioElement.pause();
        isPlaying = false;
        document.getElementById('playBtn').textContent = '播放';
        stopTimer();
    }
}

// 停止音频
function stopAudio() {
    if (isRecording && mediaRecorder) {
        // 停止录音
        mediaRecorder.stop();
        isRecording = false;
    } else if (isPlaying) {
        // 停止播放
        audioElement.pause();
        audioElement.currentTime = 0;
        isPlaying = false;
        document.getElementById('playBtn').textContent = '播放';
    }
    
    document.getElementById('stopBtn').disabled = true;
    stopTimer();
}

// 计时器相关变量
let timerFrameId;

// 开始计时器
function startTimer() {
    startTime = Date.now();
    updateTimer();
}

// 更新计时器
function updateTimer() {
    const currentTime = Date.now() - startTime;
    const seconds = Math.floor(currentTime / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    
    document.getElementById('timer').textContent = 
        `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    
    // 如果正在录音或播放，继续更新计时器
    if (isRecording || isPlaying) {
        timerFrameId = requestAnimationFrame(updateTimer);
    }
}

// 停止计时器
function stopTimer() {
    if (timerFrameId) {
        cancelAnimationFrame(timerFrameId);
        timerFrameId = null;
    }
}

// 保存录音
function saveRecording() {
    if (!audioBlob) {
        alert('没有可保存的录音');
        return;
    }
    
    // 获取设置的音高
    const pitch = document.getElementById('pitchSlider').value;
    
    // 创建录音对象
    const recording = {
        id: Date.now(),
        name: `录音_${new Date().toLocaleString()}`,
        duration: document.getElementById('timer').textContent,
        pitch: pitch,
        blob: audioBlob
    };
    
    // 保存到本地存储
    saveRecordingToStorage(recording);
    
    alert('录音已保存');
    
    // 如果当前在音乐列表页面，更新列表显示
    if (window.location.pathname.includes('music.html')) {
        displayRecordings();
    }
}

// 删除录音
function deleteRecording() {
    if (audioBlob) {
        audioBlob = null;
        audioElement.src = '';
        document.getElementById('timer').textContent = '0:00';
        document.getElementById('playBtn').disabled = true;
        document.getElementById('stopBtn').disabled = true;
        alert('录音已删除');
    }
}

// 将音频转换为WAV格式
async function convertToWav(blob) {
    return new Promise((resolve, reject) => {
        // 创建AudioContext
        const audioContext = new (window.AudioContext || window.webkitAudioContext)({
            sampleRate: 44100 // 设置标准采样率
        });
        
        // 创建FileReader读取Blob
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                // 解码音频数据
                const arrayBuffer = await audioContext.decodeAudioData(e.target.result);
                
                // 创建WAV格式数据
                const wav = encodeWAV(arrayBuffer);
                
                // 创建WAV Blob
                const wavBlob = new Blob([wav], { type: 'audio/wav' });
                
                // 关闭AudioContext
                audioContext.close();
                
                resolve(wavBlob);
            } catch (error) {
                reject(error);
            }
        };
        
        reader.onerror = reject;
        reader.readAsArrayBuffer(blob);
    });
}

// 编码为WAV格式
function encodeWAV(audioBuffer) {
    const numOfChan = audioBuffer.numberOfChannels;
    const length = audioBuffer.length * numOfChan * 2 + 44;
    const buffer = new ArrayBuffer(length);
    const view = new DataView(buffer);
    
    // WAV头信息
    writeString(view, 0, 'RIFF');
    view.setUint32(4, length - 8, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numOfChan, true);
    view.setUint32(24, audioBuffer.sampleRate, true);
    view.setUint32(28, audioBuffer.sampleRate * numOfChan * 2, true);
    view.setUint16(32, numOfChan * 2, true);
    view.setUint16(34, 16, true);
    writeString(view, 36, 'data');
    view.setUint32(40, length - 44, true);
    
    // 写入音频数据
    floatTo16BitPCM(view, 44, audioBuffer.getChannelData(0));
    if (numOfChan === 2) {
        floatTo16BitPCM(view, 44 + audioBuffer.length * 2, audioBuffer.getChannelData(1));
    }
    
    return buffer;
}

// 写入字符串到DataView
function writeString(view, offset, string) {
    for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
    }
}

// 将float32音频数据转换为16位PCM
function floatTo16BitPCM(output, offset, input) {
    for (let i = 0; i < input.length; i++, offset += 2) {
        const s = Math.max(-1, Math.min(1, input[i]));
        output.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
}

// 保存录音到本地存储
function saveRecordingToStorage(recording) {
    // 从本地存储获取现有录音
    let recordings = JSON.parse(localStorage.getItem('recordings')) || [];
    
    // 转换Blob为DataURL以便存储
    const reader = new FileReader();
    reader.onload = function(e) {
        const recordingData = {
            id: recording.id,
            name: recording.name,
            duration: recording.duration,
            pitch: recording.pitch,
            dataURL: e.target.result
        };
        
        // 添加新录音
        recordings.push(recordingData);
        
        // 保存回本地存储
        localStorage.setItem('recordings', JSON.stringify(recordings));
    };
    
    reader.readAsDataURL(recording.blob);
}

// 获取录音从本地存储
function getRecordingsFromStorage() {
    return JSON.parse(localStorage.getItem('recordings')) || [];
}

// 开始/停止麦克风测试
async function toggleMicTest() {
    const testMicBtn = document.getElementById('testMicBtn');
    const micLevelBar = document.getElementById('micLevelBar');
    const micStatus = document.getElementById('micStatus');
    
    if (!isMicTesting) {
        try {
            // 请求麦克风权限
            micTestStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            // 创建音频上下文
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            // 检查并恢复音频上下文状态
            if (audioContext.state === 'suspended') {
                await audioContext.resume();
            }
            
            // 创建音频分析器
            analyser = audioContext.createAnalyser();
            analyser.fftSize = 256;
            const bufferLength = analyser.frequencyBinCount;
            dataArray = new Uint8Array(bufferLength);
            
            // 连接音频源到分析器
            source = audioContext.createMediaStreamSource(micTestStream);
            source.connect(analyser);
            
            // 开始分析麦克风输入
            isMicTesting = true;
            testMicBtn.textContent = '停止测试';
            testMicBtn.style.backgroundColor = '#dc143c';
            micStatus.textContent = '正在测试麦克风...';
            micStatus.style.color = '#32cd32';
            
            // 开始更新音量条
            startMicTest();
            
        } catch (error) {
            console.error('麦克风测试权限请求失败:', error);
            alert('无法访问麦克风，请检查权限设置');
        }
    } else {
        // 停止麦克风测试
        stopMicTest();
    }
}

// 开始更新麦克风音量条
function startMicTest() {
    // 定期获取音频数据并更新音量条
    micTestInterval = setInterval(() => {
        analyser.getByteFrequencyData(dataArray);
        
        // 计算音量（简单计算频率数据的平均值）
        const average = dataArray.reduce((sum, value) => sum + value, 0) / dataArray.length;
        
        // 转换为百分比（0-100%）
        const level = Math.min(Math.max(average / 255 * 100, 0), 100);
        
        // 更新音量条
        const micLevelBar = document.getElementById('micLevelBar');
        const micStatus = document.getElementById('micStatus');
        
        micLevelBar.style.width = level + '%';
        
        // 更新状态文本
        if (level < 10) {
            micStatus.textContent = '请说话测试麦克风...';
            micLevelBar.style.backgroundColor = '#ff6347';
        } else if (level < 50) {
            micStatus.textContent = '麦克风工作正常（音量低）';
            micLevelBar.style.backgroundColor = '#ff8c00';
        } else {
            micStatus.textContent = '麦克风工作正常（音量高）';
            micLevelBar.style.backgroundColor = '#32cd32';
        }
    }, 100);
}

// 停止麦克风测试
function stopMicTest() {
    // 清除定时器
    if (micTestInterval) {
        clearInterval(micTestInterval);
        micTestInterval = null;
    }
    
    // 停止音频流
    if (micTestStream) {
        micTestStream.getTracks().forEach(track => track.stop());
        micTestStream = null;
    }
    
    // 关闭音频上下文
    if (audioContext) {
        audioContext.close();
        audioContext = null;
        analyser = null;
        source = null;
        dataArray = null;
    }
    
    // 更新UI
    const testMicBtn = document.getElementById('testMicBtn');
    const micLevelBar = document.getElementById('micLevelBar');
    const micStatus = document.getElementById('micStatus');
    
    isMicTesting = false;
    testMicBtn.textContent = '测试麦克风';
    testMicBtn.style.backgroundColor = '#ff6347';
    micLevelBar.style.width = '0%';
    micLevelBar.style.backgroundColor = '#32cd32';
    micStatus.textContent = '点击按钮测试麦克风';
    micStatus.style.color = '#333';
}