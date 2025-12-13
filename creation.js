// 音频上下文和相关变量
let audioContext;
let analyser;
let microphone;
let dataArray;
let bufferLength;
let isRecording = false;
let isPlaying = false;
let startTime = 0;
let recordingDuration = 0;
let timerInterval;

// 乐器和音域设置
let currentInstrument = 'piano';
const pitchRanges = {
    piano: { min: 27.5, max: 4186.01, name: '钢琴音域' },
    violin: { min: 196.0, max: 3520.0, name: '小提琴音域' },
    guitar: { min: 82.41, max: 1318.51, name: '吉他音域' },
    saxophone: { min: 164.81, max: 880.0, name: '萨克斯音域' },
    all: { min: 0, max: 20000, name: '全音域' }
};

// 获取当前音域设置
function getCurrentPitchRange(instrument) {
    // 从localStorage获取用户设置的音域范围
    const selectedRange = JSON.parse(localStorage.getItem('selectedPitchRange'));
    if (selectedRange) {
        return selectedRange;
    }
    // 如果没有用户设置，返回乐器默认音域
    return pitchRanges[instrument] || pitchRanges.all;
}

// 录音数据
const recordedNotes = [];

// DOM元素
const startRecordBtn = document.getElementById('startRecordBtn');
const stopRecordBtn = document.getElementById('stopRecordBtn');
const playRecordBtn = document.getElementById('playRecordBtn');
const saveRecordBtn = document.getElementById('saveRecordBtn');
const clearRecordBtn = document.getElementById('clearRecordBtn');
const exitBtn = document.getElementById('exitBtn');
const frequencyChart = document.getElementById('frequencyChart');
const ctx = frequencyChart.getContext('2d');
const currentFreqElement = document.getElementById('currentFreq');
const currentVolumeElement = document.getElementById('currentVolume');
const recordDurationElement = document.getElementById('recordDuration');
const noteCountElement = document.getElementById('noteCount');
const noteListElement = document.getElementById('noteList');
const instrumentButtons = document.querySelectorAll('.instrument-btn');

// 跟踪init函数是否已经被调用过
let isInitialized = false;

// 初始化
function init() {
    // 如果已经初始化过，则直接返回，避免重复绑定事件
    if (isInitialized) {
        return;
    }
    
    // 乐器选择事件
    instrumentButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            instrumentButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentInstrument = btn.dataset.instrument;
        });
    });

    // 按钮事件
    startRecordBtn.addEventListener('click', startRecording);
    stopRecordBtn.addEventListener('click', stopRecording);
    playRecordBtn.addEventListener('click', playRecording);
    saveRecordBtn.addEventListener('click', saveRecording);
    clearRecordBtn.addEventListener('click', clearRecording);
    exitBtn.addEventListener('click', exitCreation);

    // 图表点击事件
    frequencyChart.addEventListener('click', handleChartClick);

    // 初始化音频上下文
    try {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 2048;
        bufferLength = analyser.frequencyBinCount;
        dataArray = new Uint8Array(bufferLength);
    } catch (error) {
        console.error('音频上下文初始化失败:', error);
        alert('您的浏览器不支持音频功能，请使用现代浏览器重试。');
    }

    // 初始化图表
    drawFrequencyChart();
    
    // 标记为已初始化
    isInitialized = true;
}

// 开始录音
async function startRecording() {
    try {
        // 请求麦克风权限
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        
        // 设置音频节点
        microphone = audioContext.createMediaStreamSource(stream);
        microphone.connect(analyser);
        
        // 开始录音
        isRecording = true;
        startTime = Date.now();
        
        // 更新UI
        startRecordBtn.disabled = true;
        stopRecordBtn.disabled = false;
        playRecordBtn.disabled = true;
        
        // 启动计时器
        startTimer();
        
        // 开始音频分析
        analyzeAudio();
        
        console.log('录音已开始');
    } catch (error) {
        console.error('录音失败:', error);
        alert('无法访问麦克风，请检查权限设置。');
    }
}

// 停止录音
function stopRecording() {
    if (!isRecording) return;
    
    // 停止录音
    isRecording = false;
    
    // 停止计时器
    stopTimer();
    
    // 更新UI
    startRecordBtn.disabled = false;
    stopRecordBtn.disabled = true;
    playRecordBtn.disabled = recordedNotes.length === 0;
    saveRecordBtn.disabled = recordedNotes.length === 0;
    
    // 停止音频分析
    if (microphone) {
        microphone.disconnect();
    }
    
    console.log('录音已停止，记录了', recordedNotes.length, '个音符');
    updateNoteList();
}

// 播放录音
function playRecording() {
    if (isPlaying || recordedNotes.length === 0) return;
    
    isPlaying = true;
    playRecordBtn.disabled = true;
    
    // 确保音符按时间顺序播放
    const sortedNotes = [...recordedNotes].sort((a, b) => a.timestamp - b.timestamp);
    
    // 播放第一个音符
    let currentNoteIndex = 0;
    const startTime = Date.now();
    
    async function playNextNote() {
        if (currentNoteIndex >= sortedNotes.length || !isPlaying) {
            isPlaying = false;
            playRecordBtn.disabled = false;
            return;
        }
        
        const note = sortedNotes[currentNoteIndex];
        
        // 计算当前时间与录音开始时间的差值
        const elapsedTime = Date.now() - startTime;
        
        // 计算下一个音符应该播放的时间
        if (elapsedTime >= note.timestamp) {
            // 播放音符，使用平滑过渡
            await playSound(note.frequency, note.volume, note.instrument, note.duration || 600);
            
            currentNoteIndex++;
        }
        
        // 继续检查下一个音符
        if (isPlaying) {
            requestAnimationFrame(playNextNote);
        }
    }
    
    // 开始播放
    playNextNote();
}

// 清空录音
function clearRecording() {
    recordedNotes.length = 0;
    recordingDuration = 0;
    updateNoteCount();
    updateNoteList();
    updateDurationDisplay(0);
    playRecordBtn.disabled = true;
    saveRecordBtn.disabled = true;
}

// 音频分析
function analyzeAudio() {
    if (!isRecording) return;
    
    // 获取频率数据
    analyser.getByteFrequencyData(dataArray);
    
    // 计算主要频率和音量
    const { frequency, volume } = calculateFrequencyAndVolume();
    
    // 更新显示
    updateFrequencyDisplay(frequency);
    updateVolumeDisplay(volume);
    
    // 如果音量足够大，记录音符
    if (volume > 5) {
        recordNote(frequency, volume);
    }
    
    // 绘制图表
    drawFrequencyChart();
    
    // 继续分析
    requestAnimationFrame(analyzeAudio);
}

// 计算主要频率和音量
function calculateFrequencyAndVolume() {
    let maxVolume = 0;
    let maxVolumeIndex = 0;
    let totalVolume = 0;
    
    // 找到最大音量的频率
    for (let i = 0; i < bufferLength; i++) {
        totalVolume += dataArray[i];
        if (dataArray[i] > maxVolume) {
            maxVolume = dataArray[i];
            maxVolumeIndex = i;
        }
    }
    
    // 计算平均音量
    const averageVolume = totalVolume / bufferLength;
    
    // 计算实际频率
    const sampleRate = audioContext.sampleRate;
    const frequency = (maxVolumeIndex * sampleRate) / (2 * bufferLength);
    
    // 映射到当前乐器的音域
        const range = getCurrentPitchRange(currentInstrument);
        const mappedFrequency = Math.max(range.min, Math.min(range.max, frequency));
    
    return {
        frequency: Math.round(mappedFrequency * 100) / 100,
        volume: Math.round((averageVolume / 255) * 100)
    };
}

// 记录音符
function recordNote(frequency, volume) {
    // 计算当前时间戳
    const currentTimestamp = Date.now() - startTime;
    
    // 添加最小间隔检查（100毫秒），避免音符过于密集
    const lastNote = recordedNotes[recordedNotes.length - 1];
    if (lastNote && (currentTimestamp - lastNote.timestamp) < 100) {
        return; // 跳过太密集的音符
    }
    
    const note = {
        timestamp: currentTimestamp,
        frequency: frequency,
        volume: volume,
        instrument: currentInstrument,
        duration: 500 + Math.random() * 200 // 随机持续时间500-700毫秒，使播放更自然
    };
    
    recordedNotes.push(note);
    updateNoteCount();
}

// 播放声音
async function playSound(frequency, volume, instrument = currentInstrument, duration = 500) {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    // 检查并恢复音频上下文状态
    if (audioContext.state === 'suspended') {
        await audioContext.resume();
    }
    
    // 创建振荡器和增益节点
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    // 设置振荡器类型（简单模拟不同乐器）
    let oscillatorType = 'sine';
    switch (instrument) {
        case 'piano':
            oscillatorType = 'sine';
            break;
        case 'violin':
            oscillatorType = 'triangle';
            break;
        case 'guitar':
            oscillatorType = 'sawtooth';
            break;
        case 'saxophone':
            oscillatorType = 'square';
            break;
    }
    
    oscillator.type = oscillatorType;
    
    // 平滑频率变化
    oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
    
    // 设置音量，使用平滑过渡
    const volumeGain = (volume / 100) * 0.3; // 限制最大音量
    gainNode.gain.setValueAtTime(0, audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(volumeGain, audioContext.currentTime + 0.05); // 50ms的淡入
    
    // 根据持续时间设置淡出
    const durationSeconds = duration / 1000;
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + durationSeconds);
    
    // 连接节点
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    // 播放声音
    oscillator.start();
    oscillator.stop(audioContext.currentTime + durationSeconds + 0.1); // 添加一点缓冲
}

// 绘制频率图表
function drawFrequencyChart() {
    const width = frequencyChart.width;
    const height = frequencyChart.height;
    
    // 清空画布
    ctx.clearRect(0, 0, width, height);
    
    // 绘制网格
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 1;
    
    // 水平网格线（10条）
    for (let i = 0; i <= 10; i++) {
        const y = (i / 10) * height;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
        
        // 绘制Y轴标签（频率）
        const range = getCurrentPitchRange(currentInstrument);
        const freq = Math.round(range.min + (range.max - range.min) * (1 - i / 10));
        ctx.fillStyle = '#666';
        ctx.font = '12px Arial';
        ctx.textAlign = 'right';
        ctx.fillText(freq + ' Hz', width - 5, y + 4);
    }
    
    // 垂直网格线（20条）
    for (let i = 0; i <= 20; i++) {
        const x = (i / 20) * width;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
        
        // 绘制X轴标签（音量）
        const volume = Math.round((i / 20) * 100);
        ctx.fillStyle = '#666';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(volume + '%', x, height - 5);
    }
    
    // 绘制坐标轴标签
    ctx.fillStyle = '#333';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('音量大小', width / 2, height + 25);
    
    ctx.save();
    ctx.translate(-30, height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('声音频率', 0, 0);
    ctx.restore();
    
    // 绘制当前频率点
    if (dataArray && isRecording) {
        const { frequency, volume } = calculateFrequencyAndVolume();
        
        // 计算点的位置
        const range = pitchRanges[currentInstrument];
        const yRatio = (range.max - frequency) / (range.max - range.min);
        const xRatio = volume / 100;
        
        const x = xRatio * width;
        const y = yRatio * height;
        
        // 绘制点
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, 2 * Math.PI);
        ctx.fillStyle = '#4CAF50';
        ctx.fill();
        ctx.strokeStyle = '#2E7D32';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 绘制点的标签
        ctx.fillStyle = '#333';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(frequency)} Hz`, x, y - 12);
    }
    
    // 绘制记录的音符
    ctx.fillStyle = 'rgba(255, 152, 0, 0.6)';
  recordedNotes.forEach(note => {
            const range = getCurrentPitchRange(note.instrument);
            const yRatio = (range.max - note.frequency) / (range.max - range.min);
        const xRatio = note.volume / 100;
        
        const x = xRatio * width;
        const y = yRatio * height;
        
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, 2 * Math.PI);
        ctx.fill();
    });
}

// 处理图表点击事件
function handleChartClick(event) {
    const rect = frequencyChart.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    const width = frequencyChart.width;
    const height = frequencyChart.height;
    
    // 计算点击位置对应的音量和频率
    const xRatio = x / width;
    const yRatio = y / height;
    
    const volume = Math.round(xRatio * 100);
        const range = getCurrentPitchRange(currentInstrument);
        const frequency = Math.round(range.min + (range.max - range.min) * (1 - yRatio));
    
    // 播放对应的声音
    playSound(frequency, volume);
    
    // 显示提示
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(x - 60, y - 30, 120, 25);
    ctx.fillStyle = 'white';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`${frequency} Hz, ${volume}%`, x, y - 15);
    
    // 3秒后清除提示
    setTimeout(() => {
        drawFrequencyChart();
    }, 3000);
}

// 更新频率显示
function updateFrequencyDisplay(frequency) {
    currentFreqElement.textContent = Math.round(frequency) + ' Hz';
}

// 更新音量显示
function updateVolumeDisplay(volume) {
    currentVolumeElement.textContent = Math.round(volume) + '%';
}

// 计时器相关变量
let timerFrameId;

// 启动计时器
function startTimer() {
    function updateTimer() {
        recordingDuration = Date.now() - startTime;
        updateDurationDisplay(recordingDuration);
        timerFrameId = requestAnimationFrame(updateTimer);
    }
    updateTimer();
}

// 停止计时器
function stopTimer() {
    if (timerFrameId) {
        cancelAnimationFrame(timerFrameId);
        timerFrameId = null;
    }
}

// 更新时长显示
function updateDurationDisplay(duration) {
    const seconds = Math.floor(duration / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    
    recordDurationElement.textContent = 
        minutes.toString().padStart(2, '0') + ':' + 
        remainingSeconds.toString().padStart(2, '0');
}

// 更新音符计数
function updateNoteCount() {
    noteCountElement.textContent = recordedNotes.length;
}

// 更新音符列表
function updateNoteList() {
    noteListElement.innerHTML = '';
    
    if (recordedNotes.length === 0) {
        noteListElement.innerHTML = '<div class="note-item">暂无记录的音符</div>';
        return;
    }
    
    // 只显示最近的50个音符
    const recentNotes = recordedNotes.slice(-50);
    
    recentNotes.forEach((note, index) => {
        const noteElement = document.createElement('div');
        noteElement.className = 'note-item';
        noteElement.textContent = `${index + 1}. ${note.instrument} - ${Math.round(note.frequency)} Hz (${Math.round(note.volume)}%)`;
        noteListElement.appendChild(noteElement);
    });
}

// 保存录音
async function saveRecording() {
    if (recordedNotes.length === 0) return;
    
    // 创建录音数据对象
    const recordingData = {
        timestamp: new Date().toISOString(),
        duration: recordingDuration,
        instrument: currentInstrument,
        notes: recordedNotes,
        totalNotes: recordedNotes.length
    };
    
    // 保存录音数据为JSON文件
    saveJSON(recordingData, 'music_recording.json');
    
    // 生成并保存音频文件
    await generateAndSaveAudio();
}

// 保存JSON数据为文件
function saveJSON(data, filename) {
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    downloadFile(blob, filename);
}

// 生成并保存音频文件
async function generateAndSaveAudio() {
    if (recordedNotes.length === 0) return;
    
    // 创建音频上下文，设置高质量参数
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)({
        sampleRate: 44100, // 设置标准采样率
        latencyHint: 'interactive' // 低延迟设置
    });
    
    // 检查并恢复音频上下文状态
    if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
    }
    
    const destination = audioCtx.createMediaStreamDestination();
      
    // 确保音符按时间顺序播放
    const sortedNotes = [...recordedNotes].sort((a, b) => a.timestamp - b.timestamp);
    
    // 计算总时长（基于排序后的最后一个音符）
    const totalDuration = sortedNotes.length > 0 ? sortedNotes[sortedNotes.length - 1].timestamp + 1500 : 1000;
    
    // 创建所有音符
    sortedNotes.forEach(note => {
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        // 设置振荡器类型
        let oscillatorType = 'sine';
        switch (note.instrument) {
            case 'piano':
                oscillatorType = 'sine';
                break;
            case 'violin':
                oscillatorType = 'triangle';
                break;
            case 'guitar':
                oscillatorType = 'sawtooth';
                break;
            case 'saxophone':
                oscillatorType = 'square';
                break;
        }
        
        oscillator.type = oscillatorType;
        
        // 平滑频率变化
        oscillator.frequency.setValueAtTime(note.frequency, audioCtx.currentTime + (note.timestamp / 1000));
        
        // 设置音量，使用平滑过渡
        const volumeGain = (note.volume / 100) * 0.3;
        gainNode.gain.setValueAtTime(0, audioCtx.currentTime + (note.timestamp / 1000));
        gainNode.gain.linearRampToValueAtTime(volumeGain, audioCtx.currentTime + (note.timestamp / 1000) + 0.05); // 50ms的淡入
        
        // 根据音符持续时间设置淡出
        const noteDuration = note.duration || 600; // 默认600毫秒
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (note.timestamp / 1000) + (noteDuration / 1000));
        
        // 连接节点
        oscillator.connect(gainNode);
        gainNode.connect(destination);
        
        // 播放声音
        oscillator.start(audioCtx.currentTime + (note.timestamp / 1000));
        oscillator.stop(audioCtx.currentTime + (note.timestamp / 1000) + (noteDuration / 1000) + 0.1); // 添加一点缓冲
    });
    
    // 录制音频，使用高质量设置
    const options = {
        audioBitsPerSecond: 128000, // 128kbps比特率
        mimeType: 'audio/webm;codecs=opus' // 使用Opus编码
    };
    
    const mediaRecorder = new MediaRecorder(destination.stream, options);
    const audioChunks = [];
    
    mediaRecorder.ondataavailable = event => {
        if (event.data.size > 0) {
            audioChunks.push(event.data);
        }
    };
    
    mediaRecorder.onstop = async () => {
        // 创建原始Blob
        const originalBlob = new Blob(audioChunks, { type: options.mimeType });
        
        try {
            // 使用AudioContext转换为高质量WAV格式
            const wavBlob = await convertToWav(originalBlob);
            downloadFile(wavBlob, 'music_recording.wav');
            
            // 将录音保存到localStorage，以便在music.html中显示
            saveRecordingToStorage(wavBlob);
        } catch (error) {
            console.error('转换为WAV失败，使用原始格式:', error);
            downloadFile(originalBlob, 'music_recording.webm');
            
            // 将原始格式录音保存到localStorage
            saveRecordingToStorage(originalBlob);
        }
    };

    // 保存录音到localStorage
    function saveRecordingToStorage(blob) {
        // 从本地存储获取现有录音
        let recordings = JSON.parse(localStorage.getItem('recordings')) || [];
        
        // 转换Blob为DataURL以便存储
        const reader = new FileReader();
        reader.onload = function(e) {
            const recordingData = {
                id: Date.now().toString(),
                name: `创作音乐_${new Date().toLocaleString()}`,
                duration: recordingDuration || (recordedNotes.length > 0 ? recordedNotes[recordedNotes.length - 1].timestamp + 1000 : 1000),
                pitch: 'custom',
                dataURL: e.target.result
            };
            
            // 添加新录音
            recordings.push(recordingData);
            
            // 保存回本地存储
            localStorage.setItem('recordings', JSON.stringify(recordings));
            
            // 显示成功保存提示
            alert('音乐已保存到录音列表！');
        };
        
        reader.readAsDataURL(blob);
    };
    
    mediaRecorder.start();
    
    // 停止录制
    setTimeout(() => {
        mediaRecorder.stop();
    }, totalDuration);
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

// 下载文件
function downloadFile(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// 退出创作页面
function exitCreation() {
    // 返回主页面
    window.location.href = 'index.html';
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', init);

// 添加localStorage监听器以实现设置同步
window.addEventListener('storage', (e) => {
    if (e.key === 'selectedPitchRange') {
        // 音域设置已更改，无需额外操作，因为getCurrentPitchRange会自动获取最新设置
        console.log('音域设置已更新');
    }
});