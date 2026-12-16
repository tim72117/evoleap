// 請它建立 projects 之後,資料夾出現在家目錄
document.querySelector('#fin-mk').addEventListener('click', function () { document.querySelector('#fin').classList.add('made'); });
// 拒絕刪除後打開下載資料夾:六個檔案都還在
document.querySelector('#fin-dl').addEventListener('click', function () {
  document.querySelector('#fin').classList.add('downloads');
  document.querySelector('.fin-title').textContent = '下載';
});
