// 원래 목업 비율을 유지하면서 작은 화면에 맞춥니다.
(function () {
    const frame = document.querySelector('.phone-frame');
    if (!frame) return;

    function fitPhone() {
        const availableWidth = Math.max(1, window.innerWidth - 24);
        const availableHeight = Math.max(1, window.innerHeight - 24);
        const scale = Math.min(1, availableWidth / frame.offsetWidth, availableHeight / frame.offsetHeight);
        frame.style.transform = `scale(${scale})`;
    }

    fitPhone();
    window.addEventListener('resize', fitPhone);
})();