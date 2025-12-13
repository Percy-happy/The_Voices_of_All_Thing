// 主JS文件 - 处理页面导航和基础功能

// 返回上一页
function goBack() {
    window.history.back();
}

// 页面加载完成后执行
document.addEventListener('DOMContentLoaded', function() {
    // 页面初始化完成
});

// 获取音域设置
function getPitchRangeSetting() {
    return JSON.parse(localStorage.getItem('selectedPitchRange')) || {
        min: 20.00,
        max: 20000.00,
        name: '所有音域'
    };
}

// 设置音域
function setPitchRange(range) {
    localStorage.setItem('selectedPitchRange', JSON.stringify(range));
}

// 格式化时间
function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// 显示通知
function showNotification(message, type = 'info') {
    // 创建通知元素
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    
    // 设置样式
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 5px;
        color: white;
        font-weight: bold;
        z-index: 1000;
        animation: slideIn 0.3s ease;
    `;
    
    // 根据类型设置背景色
    switch(type) {
        case 'success':
            notification.style.backgroundColor = '#32cd32';
            break;
        case 'error':
            notification.style.backgroundColor = '#dc143c';
            break;
        case 'warning':
            notification.style.backgroundColor = '#ff8c00';
            break;
        default:
            notification.style.backgroundColor = '#1e90ff';
    }
    
    // 添加到页面
    document.body.appendChild(notification);
    
    // 3秒后移除通知
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
            notification.remove();
        }, 300);
    }, 3000);
}

// 添加动画样式
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);