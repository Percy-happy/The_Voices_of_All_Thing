// 设置相关功能

// 音域范围定义
const pitchRanges = {
    piano: { min: 27.5, max: 4186.01, name: '钢琴' },
    violin: { min: 196.00, max: 3135.96, name: '小提琴' },
    guitar: { min: 82.41, max: 1318.51, name: '吉他' },
    saxophone: { min: 164.81, max: 880.00, name: '萨克斯风' },
    all: { min: 20.00, max: 20000.00, name: '所有音域' }
};

// 选择乐器音域
function selectPitchRange(instrument) {
    // 获取音域范围
    const range = pitchRanges[instrument];
    
    // 检查是否有用户自定义的音域设置
    const customRange = localStorage.getItem(`customPitchRange_${instrument}`);
    if (customRange) {
        // 使用用户自定义的音域范围
        const parsedRange = JSON.parse(customRange);
        parsedRange.name = range.name;
        
        // 保存设置到本地存储
        localStorage.setItem('selectedPitchRange', JSON.stringify(parsedRange));
        
        // 显示选择信息
        alert(`已选择${parsedRange.name}音域（自定义）：${Math.round(parsedRange.min)}Hz - ${Math.round(parsedRange.max)}Hz`);
    } else {
        // 使用默认音域范围
        localStorage.setItem('selectedPitchRange', JSON.stringify(range));
        
        // 显示选择信息
        alert(`已选择${range.name}音域：${Math.round(range.min)}Hz - ${Math.round(range.max)}Hz`);
    }
    
    // 更新设置界面
    updateSettingsUI();
}

// 选择所有音域
function selectAllPitchRanges() {
    selectPitchRange('all');
}



// 自定义乐器音域
function customizePitchRange(instrument) {
    const defaultRange = pitchRanges[instrument];
    
    // 获取当前自定义音域（如果有）
    const currentCustom = localStorage.getItem(`customPitchRange_${instrument}`);
    const currentRange = currentCustom ? JSON.parse(currentCustom) : defaultRange;
    
    // 使用prompt获取用户输入
    const minFreq = prompt(`设置${defaultRange.name}的最低频率(Hz)：\n默认: ${Math.round(defaultRange.min)}Hz`, Math.round(currentRange.min));
    const maxFreq = prompt(`设置${defaultRange.name}的最高频率(Hz)：\n默认: ${Math.round(defaultRange.max)}Hz`, Math.round(currentRange.max));
    
    // 验证输入
    if (minFreq !== null && maxFreq !== null) {
        const min = parseFloat(minFreq);
        const max = parseFloat(maxFreq);
        
        if (!isNaN(min) && !isNaN(max) && min > 0 && max > min && max <= 20000) {
            // 创建自定义音域对象
            const customRange = {
                min: min,
                max: max,
                name: defaultRange.name
            };
            
            // 保存自定义音域到本地存储
            localStorage.setItem(`customPitchRange_${instrument}`, JSON.stringify(customRange));
            
            // 自动选择这个自定义音域
            localStorage.setItem('selectedPitchRange', JSON.stringify(customRange));
            
            // 显示成功信息
            alert(`已更新${defaultRange.name}自定义音域：${Math.round(min)}Hz - ${Math.round(max)}Hz`);
            
            // 更新设置界面
            updateSettingsUI();
        } else {
            alert('输入无效，请确保：\n1. 频率值为正数\n2. 最高频率大于最低频率\n3. 最高频率不超过20000Hz');
        }
    }
}

// 重置乐器音域为默认值
function resetPitchRange(instrument) {
    // 删除自定义音域设置
    localStorage.removeItem(`customPitchRange_${instrument}`);
    
    // 更新设置界面
    updateSettingsUI();
    
    alert(`已将${pitchRanges[instrument].name}音域重置为默认值`);
}

// 更新设置界面
function updateSettingsUI() {
    // 获取当前音域设置
    const selectedRange = JSON.parse(localStorage.getItem('selectedPitchRange')) || pitchRanges.all;
    
    // 更新所有音域显示
    const settingItems = document.querySelectorAll('.setting-item');
    settingItems.forEach((item, index) => {
        const valueSpan = item.querySelector('.setting-value');
        if (valueSpan) {
            // 根据乐器类型显示相应的音域范围
            let range;
            let instrument;
            
            switch(index) {
                case 0: 
                    instrument = 'piano';
                    range = pitchRanges.piano;
                    break;
                case 1: 
                    instrument = 'violin';
                    range = pitchRanges.violin;
                    break;
                case 2: 
                    instrument = 'guitar';
                    range = pitchRanges.guitar;
                    break;
                case 3: 
                    instrument = 'saxophone';
                    range = pitchRanges.saxophone;
                    break;
                case 4: 
                    instrument = 'all';
                    range = pitchRanges.all;
                    break;
                default: 
                    instrument = 'all';
                    range = pitchRanges.all;
            }
            
            // 检查是否有用户自定义的音域设置
            const customRange = localStorage.getItem(`customPitchRange_${instrument}`);
            if (customRange && instrument !== 'all') {
                const parsedCustom = JSON.parse(customRange);
                valueSpan.textContent = `${Math.round(parsedCustom.min)}Hz - ${Math.round(parsedCustom.max)}Hz ⚙️`;
            } else {
                valueSpan.textContent = `${Math.round(range.min)}Hz - ${Math.round(range.max)}Hz`;
            }
        }
    });
}

// 页面加载时应用设置
document.addEventListener('DOMContentLoaded', function() {
    // 更新设置界面
    updateSettingsUI();
});