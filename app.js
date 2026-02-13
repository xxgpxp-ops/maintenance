(function () {
  'use strict';

  var C = window.SWCommon;
  var STORAGE_KEY = C.CONFIG.STORAGE_KEY;
  var getCell = C.getCell;
  var shouldBeBeigeForModify = C.shouldBeBeigeForModify;
  var findColumnIndices = C.findColumnIndices;
  var createValueCell = C.createValueCell;
  var createConfirmInputCell = C.createConfirmInputCell;
  var createModifyInputCell = C.createModifyInputCell;
  var createHeaderRow = C.createHeaderRow;
  var createFilterRow = C.createFilterRow;

  var datasets = [];
  var confirmColIndex = -1;
  var modifyColIndex = -1;
  var confirmAnchorRow = null;
  var confirmEndRow = null;
  var isConfirmSelecting = false;

  var emptyState = document.getElementById('emptyState');
  var tableSection = document.getElementById('tableSection');
  var tableHead = document.getElementById('tableHead');
  var tableBody = document.getElementById('tableBody');
  var recordCount = document.getElementById('recordCount');
  var exportBtn = document.getElementById('exportBtn');
  var uploadBtn = document.getElementById('uploadBtn');
  var uploadBtnEmpty = document.getElementById('uploadBtnEmpty');
  var uploadModal = document.getElementById('uploadModal');
  var modalFileInput = document.getElementById('modalFileInput');
  var modalCloseBtn = document.getElementById('modalCloseBtn');

  function getLatest() {
    return datasets.length > 0 ? datasets[0] : null;
  }

  function loadFromStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (data && Array.isArray(data.datasets)) return data;
    } catch (e) {}
    return null;
  }

  function saveToStorage() {
    try {
      var prev = loadFromStorage();
      var payload = { datasets: datasets };
      if (prev && prev.pastSelectedId) payload.pastSelectedId = prev.pastSelectedId;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {}
  }

  function parseFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function (e) {
        try {
          var wb = XLSX.read(e.target.result, { type: 'array', cellDates: true });
          var firstSheet = wb.SheetNames[0];
          var sheet = wb.Sheets[firstSheet];
          var data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false });
          if (!data.length) {
            reject(new Error('시트에 데이터가 없습니다.'));
            return;
          }
          var headers = data[0].map(function (h) { return h == null ? '' : String(h).trim(); });
          var rows = [];
          for (var i = 1; i < data.length; i++) {
            var r = data[i];
            var row = [];
            for (var c = 0; c < headers.length; c++) {
              row.push(r[c] == null ? '' : String(r[c]).trim());
            }
            while (row.length < headers.length) row.push('');
            rows.push(row);
          }
          resolve({ headers: headers, rows: rows });
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = function () { reject(new Error('파일을 읽을 수 없습니다.')); };
      reader.readAsArrayBuffer(file);
    });
  }

  function addDataset(name, headers, rows) {
    var id = 'ds_' + Date.now();
    datasets.unshift({
      id: id,
      name: name,
      headers: headers,
      rows: rows
    });
    saveToStorage();
    renderTable();
    emptyState.classList.add('hidden');
    tableSection.classList.remove('hidden');
  }

  function renderTable() {
    var cur = getLatest();
    if (!cur || !cur.headers || !cur.headers.length) {
      tableSection.classList.add('hidden');
      emptyState.classList.remove('hidden');
      return;
    }

    var headers = cur.headers;
    var rows = cur.rows;
    var indices = findColumnIndices(headers);
    confirmColIndex = indices.confirmColIndex;
    modifyColIndex = indices.modifyColIndex;

    tableHead.innerHTML = '';
    tableBody.innerHTML = '';

    tableHead.appendChild(createHeaderRow(headers));
    tableHead.appendChild(createFilterRow(headers, confirmColIndex, modifyColIndex));

    rows.forEach(function (row, rowIndex) {
      var tr = document.createElement('tr');
      tr.setAttribute('data-row-index', rowIndex);
      var confirmValForRow = confirmColIndex >= 0 ? getCell(row, confirmColIndex) : '';
      headers.forEach(function (_, colIndex) {
        var val = getCell(row, colIndex);
        var td;
        if (colIndex === confirmColIndex) {
          td = createConfirmInputCell({
            value: val,
            rowIndex: rowIndex,
            colIndex: colIndex,
            onChange: onConfirmChange,
            onBlur: onConfirmChange,
            onInput: toggleCellEmpty,
            onPaste: onConfirmPaste,
            onMouseDown: onConfirmMouseDown,
            onMouseEnter: onConfirmMouseEnter
          });
        } else if (colIndex === modifyColIndex) {
          td = createModifyInputCell({
            value: val,
            rowIndex: rowIndex,
            colIndex: colIndex,
            isBeige: shouldBeBeigeForModify(confirmValForRow),
            onChange: onModifyChange,
            onBlur: onModifyChange,
            onInput: toggleCellEmpty
          });
        } else {
          td = createValueCell(val, function () { return getCell(row, colIndex); });
        }
        tr.appendChild(td);
      });
      tableBody.appendChild(tr);
    });

    document.querySelectorAll('.' + C.CONFIG.CLASS_FILTER_INPUT).forEach(function (input) {
      input.addEventListener('input', applyFilters);
      input.addEventListener('change', applyFilters);
    });

    updateRecordCount();
  }

  function toggleCellEmpty(e) {
    var el = e.target;
    el.classList.toggle('cell-empty', !(el.value || '').trim());
  }

  function updateModifyCellStyle(rowIndex) {
    var cur = getLatest();
    if (!cur || confirmColIndex < 0 || modifyColIndex < 0) return;
    var confirmVal = getCell(cur.rows[rowIndex], confirmColIndex);
    var tr = tableBody.querySelector('tr[data-row-index="' + rowIndex + '"]');
    if (!tr) return;
    var modifyInput = tr.querySelector('input[data-col="' + modifyColIndex + '"]');
    if (!modifyInput) return;
    modifyInput.classList.toggle('cell-empty', shouldBeBeigeForModify(confirmVal));
  }

  function onConfirmChange(e) {
    var input = e.target;
    var rowIndex = parseInt(input.getAttribute('data-row'), 10);
    var colIndex = parseInt(input.getAttribute('data-col'), 10);
    var value = (input.value || '').trim();
    var cur = getLatest();
    if (cur && rowIndex >= 0 && rowIndex < cur.rows.length) {
      cur.rows[rowIndex][colIndex] = value;
      saveToStorage();
    }
    input.classList.toggle('cell-empty', !value);
    if (modifyColIndex >= 0) {
      updateModifyCellStyle(rowIndex);
    }
  }

  function updateConfirmSelection() {
    tableBody.querySelectorAll('.confirm-input').forEach(function (inp) {
      inp.classList.remove('confirm-selected');
    });
    if (confirmAnchorRow == null || confirmEndRow == null) return;
    var start = Math.min(confirmAnchorRow, confirmEndRow);
    var end = Math.max(confirmAnchorRow, confirmEndRow);
    for (var r = start; r <= end; r++) {
      var tr = tableBody.querySelector('tr[data-row-index="' + r + '"]');
      var cell = tr ? tr.querySelector('.confirm-input') : null;
      if (cell) cell.classList.add('confirm-selected');
    }
  }

  function onConfirmMouseDown(e) {
    var rowIndex = parseInt(e.target.getAttribute('data-row'), 10);
    if (e.shiftKey) {
      confirmEndRow = rowIndex;
      if (confirmAnchorRow == null) confirmAnchorRow = rowIndex;
    } else {
      confirmAnchorRow = rowIndex;
      confirmEndRow = rowIndex;
      isConfirmSelecting = true;
    }
    updateConfirmSelection();
  }

  function onConfirmMouseEnter(e) {
    if (!isConfirmSelecting) return;
    var rowIndex = parseInt(e.target.getAttribute('data-row'), 10);
    confirmEndRow = rowIndex;
    updateConfirmSelection();
  }

  function onConfirmPaste(e) {
    var input = e.target;
    var rowIndex = parseInt(input.getAttribute('data-row'), 10);
    var colIndex = confirmColIndex;
    var cur = getLatest();
    if (!cur || confirmColIndex < 0) return;

    var pasted = (e.clipboardData || window.clipboardData).getData('text');
    var valueToFill = (pasted || '').trim();
    if (valueToFill === '') return;

    var startRow = rowIndex;
    var endRow = rowIndex;
    if (confirmAnchorRow != null && confirmEndRow != null) {
      startRow = Math.min(confirmAnchorRow, confirmEndRow);
      endRow = Math.max(confirmAnchorRow, confirmEndRow);
    }

    e.preventDefault();
    for (var i = startRow; i <= endRow && i < cur.rows.length; i++) {
      cur.rows[i][colIndex] = valueToFill;
    }
    saveToStorage();

    for (var j = startRow; j <= endRow && j < cur.rows.length; j++) {
      var tr = tableBody.querySelector('tr[data-row-index="' + j + '"]');
      var cell = tr ? tr.querySelector('.confirm-input') : null;
      if (cell) {
        cell.value = valueToFill;
        cell.classList.toggle('cell-empty', !valueToFill);
      }
      if (modifyColIndex >= 0) {
        updateModifyCellStyle(j);
      }
    }

    confirmAnchorRow = null;
    confirmEndRow = null;
    updateConfirmSelection();
  }

  function onModifyChange(e) {
    var input = e.target;
    var rowIndex = parseInt(input.getAttribute('data-row'), 10);
    var colIndex = parseInt(input.getAttribute('data-col'), 10);
    var value = (input.value || '').trim();
    var cur = getLatest();
    if (cur && rowIndex >= 0 && rowIndex < cur.rows.length) {
      cur.rows[rowIndex][colIndex] = value;
      saveToStorage();
    }
    input.classList.toggle('cell-empty', !value);
  }

  function applyFilters() {
    var cur = getLatest();
    if (!cur) return;
    var rows = cur.rows;
    var filters = [];
    document.querySelectorAll('.filter-input').forEach(function (input) {
      var col = parseInt(input.getAttribute('data-filter-col'), 10);
      var val = (input.value || '').trim().toLowerCase();
      filters[col] = val;
    });

    tableBody.querySelectorAll('tr').forEach(function (tr) {
      var rowIndex = parseInt(tr.getAttribute('data-row-index'), 10);
      var row = rows[rowIndex];
      var show = true;
      for (var c = 0; c < filters.length; c++) {
        if (!filters[c]) continue;
        var cellVal = (getCell(row, c) || '').toLowerCase();
        if (cellVal.indexOf(filters[c]) === -1) {
          show = false;
          break;
        }
      }
      tr.style.display = show ? '' : 'none';
    });
    updateRecordCount();
  }

  function updateRecordCount() {
    var cur = getLatest();
    if (!cur) return;
    var visible = tableBody.querySelectorAll('tr:not([style*="display: none"])').length;
    var total = cur.rows.length;
    recordCount.textContent = '표시: ' + visible + ' / 전체: ' + total + '건';
  }

  function handleFile(file) {
    if (!file || (!/\.(xlsx|xls)$/i.test(file.name))) {
      alert('엑셀 파일(.xlsx, .xls)만 업로드 가능합니다.');
      return;
    }
    parseFile(file).then(function (result) {
      var name = (file.name || '엑셀').replace(/\.(xlsx|xls)$/i, '') + ' ' + new Date().toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      addDataset(name, result.headers, result.rows);
      uploadModal.classList.add('hidden');
      modalFileInput.value = '';
    }).catch(function (err) {
      alert(err.message || '파일 처리 중 오류가 발생했습니다.');
    });
  }

  function openUploadModal() {
    uploadModal.classList.remove('hidden');
  }

  if (uploadBtn) uploadBtn.addEventListener('click', openUploadModal);
  if (uploadBtnEmpty) uploadBtnEmpty.addEventListener('click', openUploadModal);

  document.addEventListener('mouseup', function () {
    isConfirmSelecting = false;
  });

  modalCloseBtn.addEventListener('click', function () {
    uploadModal.classList.add('hidden');
    modalFileInput.value = '';
  });

  uploadModal.addEventListener('click', function (e) {
    if (e.target === uploadModal) {
      uploadModal.classList.add('hidden');
      modalFileInput.value = '';
    }
  });

  modalFileInput.addEventListener('change', function () {
    var file = modalFileInput.files[0];
    handleFile(file);
  });

  exportBtn.addEventListener('click', function () {
    var cur = getLatest();
    if (!cur || !cur.headers || !cur.rows.length) {
      alert('내보낼 데이터가 없습니다.');
      return;
    }
    var aoa = [cur.headers].concat(cur.rows);
    var ws = XLSX.utils.aoa_to_sheet(aoa);
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'SW목록');
    XLSX.writeFile(wb, 'SW_사용현황_' + new Date().toISOString().slice(0, 10) + '.xlsx');
  });

  (function init() {
    var stored = loadFromStorage();
    if (stored && Array.isArray(stored.datasets) && stored.datasets.length > 0) {
      datasets = stored.datasets;
      renderTable();
      emptyState.classList.add('hidden');
      tableSection.classList.remove('hidden');
    } else {
      emptyState.classList.remove('hidden');
      tableSection.classList.add('hidden');
    }
  })();
})();
