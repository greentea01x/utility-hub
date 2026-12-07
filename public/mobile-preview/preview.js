const widthPicker = document.getElementById('preview-width');
const pagePicker = document.getElementById('preview-page');
const frame = document.getElementById('mobile-screen');
const device = document.querySelector('.device');
const status = document.querySelector('.preview-status');

function updateStatus() {
  status.textContent = `${Math.round(frame.getBoundingClientRect().width)} × 844 · ${pagePicker.selectedOptions[0].textContent}`;
}

widthPicker.addEventListener('change', () => {
  device.dataset.deviceWidth = widthPicker.value;
  updateStatus();
});
pagePicker.addEventListener('change', () => {
  frame.src = pagePicker.value;
  updateStatus();
});
frame.addEventListener('load', () => {
  try {
    const path = frame.contentWindow.location.pathname;
    const option = [...pagePicker.options].find((item) => item.value === path);
    if (option) pagePicker.value = option.value;
    updateStatus();
    if (path.startsWith('/receipts/'))
      status.textContent = `${Math.round(frame.getBoundingClientRect().width)} × 844 · ใบเสร็จรับเงิน`;
  } catch {
    status.textContent = 'เลือกหน้าจากเมนูเพื่อกลับเข้าสู่ระบบ';
  }
});
window.addEventListener('resize', updateStatus);
