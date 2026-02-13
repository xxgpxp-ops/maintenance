(function () {
  'use strict';

  var C = window.SWCommon;
  var STORAGE_KEY = C.CONFIG.STORAGE_KEY;
  var getCell = C.getCell;
  var findColumnIndices = C.findColumnIndices;
  var createValueCell = C.createValueCell;
  var createConfirmInputCell = C.createConfirmInputCell;
  var createModifyInputCell = C.createModifyInputCell;
  var createHeaderRow = C.createHeaderRow;

  var headers = [];
  var allRows = [];
  var filteredRows = [];
  var confirmColIndex = -1;
  var modifyColIndex = -1;
  var confirmAnchorRow = null;
  var confirmEndRow = null;
  var isConfirmSelecting = false;

  var uploadSection = document.getElementById('uploadSection');
  var tableSection = document.getElementById('tableSection');
  var tableHead = document.getElementById('tableHead');
  var tableBody = document.getElementById('tableBody');
  var recordCount = document.getElementById('recordCount');
  var exportBtn = document.getElementById('exportBtn');

  function loadFromStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (data && Array.isArray(data.datasets) && data.datasets.length > 0) {
        return data.datasets[0];
      }
    } catch (e) {}
    return null;
  }

  function saveToStorage() {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.datasets) || data.datasets.length === 0) return;
      data.datasets[0].headers = headers;
      data.datasets[0].rows = allRows;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function getConfirmValue(row) {
    return confirmColIndex >= 0 ? (getCell(row, confirmColIndex) || '').trim() : '';
  }

  function filterUnconfirmed() {
    filteredRows = allRows.filter(function (row) {
      return getConfirmValue(row) === '';
    });
  }

  function rowIndexInAll(rowIndexInFiltered) {
    var row = filteredRows[rowIndexInFiltered];
    return allRows.indexOf(row);
  }

  function toggleCellEmpty(e) {
    var el = e.target;
    el.classList.toggle('cell-empty', !(el.value || '').trim());
  }

  function onConfirmChange(e) {
    var input = e.target;
    var filteredRowIndex = parseInt(input.getAttribute('data-row'), 10);
    var colIndex = parseInt(input.getAttribute('data-col'), 10);
    var value = (input.value || '').trim();
    var realIndex = rowIndexInAll(filteredRowIndex);
    if (realIndex >= 0 && realIndex < allRows.length && colIndex >= 0 && colIndex < headers.length) {
      allRows[realIndex][colIndex] = value;
      saveToStorage();
    }
    input.classList.toggle('cell-empty', !value);
    setTimeout(function () {
      filterUnconfirmed();
      renderTable();
    }, 0);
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
    var filteredRowIndex = parseInt(input.getAttribute('data-row'), 10);
    var colIndex = confirmColIndex;
    var pasted = (e.clipboardData || window.clipboardData).getData('text');
    var valueToFill = (pasted || '').trim();
    if (valueToFill === '') return;

    var startRow = filteredRowIndex;
    var endRow = filteredRowIndex;
    if (confirmAnchorRow != null && confirmEndRow != null) {
      startRow = Math.min(confirmAnchorRow, confirmEndRow);
      endRow = Math.max(confirmAnchorRow, confirmEndRow);
    }

    e.preventDefault();
    for (var i = startRow; i <= endRow && i < filteredRows.length; i++) {
      var realIndex = rowIndexInAll(i);
      if (realIndex >= 0 && realIndex < allRows.length) {
        allRows[realIndex][colIndex] = valueToFill;
      }
    }
    saveToStorage();
    confirmAnchorRow = null;
    confirmEndRow = null;
    filterUnconfirmed();
    renderTable();
  }

  function onModifyChange(e) {
    var input = e.target;
    var filteredRowIndex = parseInt(input.getAttribute('data-row'), 10);
    var colIndex = parseInt(input.getAttribute('data-col'), 10);
    var value = (input.value || '').trim();
    var realIndex = rowIndexInAll(filteredRowIndex);
    if (realIndex >= 0 && realIndex < allRows.length && colIndex >= 0 && colIndex < headers.length) {
      allRows[realIndex][colIndex] = value;
      saveToStorage();
    }
    input.classList.toggle('cell-empty', !value);
    setTimeout(function () {
      filterUnconfirmed();
      renderTable();
    }, 0);
  }

  function renderTable() {
    if (!headers.length) return;

    var indices = findColumnIndices(headers);
    confirmColIndex = indices.confirmColIndex;
    modifyColIndex = indices.modifyColIndex;

    tableHead.innerHTML = '';
    tableBody.innerHTML = '';

    tableHead.appendChild(createHeaderRow(headers));

    filteredRows.forEach(function (row, rowIndex) {
      var tr = document.createElement('tr');
      tr.setAttribute('data-row-index', rowIndex);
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
            isBeige: !val,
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

    recordCount.textContent = '미입력: ' + filteredRows.length + '건 (전체 ' + allRows.length + '건 중)';
  }

  document.addEventListener('mouseup', function () {
    isConfirmSelecting = false;
  });

  exportBtn.addEventListener('click', function () {
    if (!headers.length || !filteredRows.length) {
      alert('내보낼 데이터가 없습니다.');
      return;
    }
    var XLSX = window.XLSX;
    if (!XLSX) return;
    var aoa = [headers].concat(filteredRows);
    var ws = XLSX.utils.aoa_to_sheet(aoa);
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'SW미입력목록');
    XLSX.writeFile(wb, 'SW_미입력목록_' + new Date().toISOString().slice(0, 10) + '.xlsx');
  });

  (function init() {
    var ds = loadFromStorage();
    if (!ds || !ds.headers || !ds.headers.length) {
      uploadSection.classList.remove('hidden');
      tableSection.classList.add('hidden');
      return;
    }
    headers = ds.headers;
    allRows = ds.rows || [];
    var indices = findColumnIndices(headers);
    confirmColIndex = indices.confirmColIndex;
    modifyColIndex = indices.modifyColIndex;
    filterUnconfirmed();
    if (filteredRows.length === 0) {
      uploadSection.classList.remove('hidden');
      tableSection.classList.add('hidden');
      var infoEl = document.querySelector('.unconfirmed-info');
      if (infoEl) infoEl.textContent = '담당자 확인이 비어 있는 항목이 없습니다. 최신 목록에서 엑셀을 업로드했는지, 또는 모든 항목이 이미 입력되었는지 확인하세요.';
    } else {
      uploadSection.classList.add('hidden');
      tableSection.classList.remove('hidden');
      renderTable();
    }
  })();
})();
