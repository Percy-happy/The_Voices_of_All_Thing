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
    piano: { min: 27.5, max: 4186.01 },
    violin: { min: 196.0, max: 3520.0 },
    guitar: { min: 82.41, max: 1318.51 },
    saxophone: { min: 164.81, max: 880.0 }
};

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

// 初始化
function init() {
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
    
    let currentNoteIndex = 0;
    
    function playNextNote() {
        if (currentNoteIndex >= recordedNotes.length || !isPlaying) {
            isPlaying = false;
            playRecordBtn.disabled = false;
            return;
        }
        
        const note = recordedNotes[currentNoteIndex];
        playSound(note.frequency, note.volume, note.instrument);
        
        currentNoteIndex++;
        setTimeout(playNextNote, 100); // 每个音符间隔100ms
    }
    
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
    const range = pitchRanges[currentInstrument];
    const mappedFrequency = Math.max(range.min, Math.min(range.max, frequency));
    
    return {
        frequency: Math.round(mappedFrequency * 100) / 100,
        volume: Math.round((averageVolume / 255) * 100)
    };
}

// 记录音符
function recordNote(frequency, volume) {
    const note = {
        timestamp: Date.now() - startTime,
        frequency: frequency,
        volume: volume,
        instrument: currentInstrument
    };
    
    recordedNotes.push(note);
    updateNoteCount();
}

// 播放声音
function playSound(frequency, volume, instrument = currentInstrument) {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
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
    oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
    
    // 设置音量
    const volumeGain = (volume / 100) * 0.3; // 限制最大音量
    gainNode.gain.setValueAtTime(volumeGain, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.5);
    
    // 连接节点
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    // 播放声音
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.5);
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
        const range = pitchRanges[currentInstrument];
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
        const range = pitchRanges[note.instrument];
        const yRatio = (range.max - note.frequency) / (range.max - note.min);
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
    const range = pitchRanges[currentInstrument];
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

// 启动计时器
function startTimer() {
    timerInterval = setInterval(() => {
        recordingDuration = Date.now() - startTime;
        updateDurationDisplay(recordingDuration);
    }, 100);
}

// 停止计时器
function stopTimer() {
    clearInterval(timerInterval);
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
function saveRecording() {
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
    generateAndSaveAudio();
}

// 保存JSON数据为文件
function saveJSON(data, filename) {
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    downloadFile(blob, filename);
}

// 生成并保存音频文件
function generateAndSaveAudio() {
    if (recordedNotes.length === 0) return;
    
    // 创建音频上下文
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const destination = audioCtx.createMediaStreamDestination();
    
    // 计算总时长
    const totalDuration = recordedNotes[recordedNotes.length - 1].timestamp + 1000;
    
    // 创建所有音符
    recordedNotes.forEach(note => {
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
        oscillator.frequency.setValueAtTime(note.frequency, audioCtx.currentTime + (note.timestamp / 1000));
        
        // 设置音量
        const volumeGain = (note.volume / 100) * 0.3;
        gainNode.gain.setValueAtTime(volumeGain, audioCtx.currentTime + (note.timestamp / 1000));
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (note.timestamp / 1000) + 0.5);
        
        // 连接节点
        oscillator.connect(gainNode);
        gainNode.connect(destination);
        
        // 播放声音
        oscillator.start(audioCtx.currentTime + (note.timestamp / 1000));
        oscillator.stop(audioCtx.currentTime + (note.timestamp / 1000) + 0.5);
    });
    
    // 录制音频
    const mediaRecorder = new MediaRecorder(destination.stream);
    const audioChunks = [];
    
    mediaRecorder.ondataavailable = event => {
        if (event.data.size > 0) {
            audioChunks.push(event.data);
        }
    };
    
    mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunks, { type: 'audio/wav' });
        downloadFile(audioBlob, 'music_recording.wav');
    };
    
    mediaRecorder.start();
    
    // 停止录制
    setTimeout(() => {
        mediaRecorder.stop();
    }, totalDuration);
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