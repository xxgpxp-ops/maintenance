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
  var pastDatasets = [];
  var pastSelectedId = null;
  var confirmColIndex = -1;
  var modifyColIndex = -1;
  var confirmAnchorRow = null;
  var confirmEndRow = null;
  var isConfirmSelecting = false;

  var sidebar = document.getElementById('sidebar');
  var datasetList = document.getElementById('datasetList');
  var pastEmptyState = document.getElementById('pastEmptyState');
  var tableSection = document.getElementById('tableSection');
  var tableHead = document.getElementById('tableHead');
  var tableBody = document.getElementById('tableBody');
  var recordCount = document.getElementById('recordCount');
  var exportBtn = document.getElementById('exportBtn');

  function getSelectedPast() {
    if (!pastSelectedId) return pastDatasets[0] || null;
    for (var i = 0; i < pastDatasets.length; i++) {
      if (pastDatasets[i].id === pastSelectedId) return pastDatasets[i];
    }
    return pastDatasets[0] || null;
  }

  function loadFromStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {}
    return null;
  }

  function saveToStorage() {
    try {
      var payload = { datasets: datasets };
      payload.pastSelectedId = pastSelectedId;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {}
  }

  function findDatasetIndexById(id) {
    for (var i = 0; i < datasets.length; i++) {
      if (datasets[i].id === id) return i;
    }
    return -1;
  }

  function renderSidebar() {
    datasetList.innerHTML = '';
    pastDatasets.forEach(function (ds) {
      var li = document.createElement('li');
      if (ds.id === pastSelectedId) li.classList.add('active');

      var span = document.createElement('span');
      span.className = 'dataset-name';
      span.textContent = ds.name;
      span.setAttribute('data-id', ds.id);
      span.addEventListener('click', function (e) {
        if (span.querySelector('.dataset-name-edit')) return;
        var id = span.getAttribute('data-id');
        selectPast(id);
      });
      span.addEventListener('dblclick', function (e) {
        e.preventDefault();
        e.stopPropagation();
        startEditName(span, ds);
      });
      li.appendChild(span);
      datasetList.appendChild(li);
    });
  }

  function startEditName(span, ds) {
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'dataset-name-edit';
    input.value = ds.name;
    input.setAttribute('data-id', ds.id);
    span.textContent = '';
    span.appendChild(input);
    input.focus();
    input.select();

    function finishEdit() {
      var newName = (input.value || '').trim();
      if (newName) {
        ds.name = newName;
        saveToStorage();
      }
      span.removeChild(input);
      span.textContent = ds.name;
    }

    input.addEventListener('blur', finishEdit);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        input.blur();
      }
    });
  }

  function selectPast(id) {
    pastSelectedId = id;
    saveToStorage();
    renderSidebar();
    renderTable();
  }

  function renderTable() {
    var cur = getSelectedPast();
    if (!cur || !cur.headers || !cur.headers.length) {
      tableSection.classList.add('hidden');
      pastEmptyState.classList.remove('hidden');
      return;
    }

    pastEmptyState.classList.add('hidden');
    tableSection.classList.remove('hidden');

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

  function onConfirmChange(e) {
    var input = e.target;
    var rowIndex = parseInt(input.getAttribute('data-row'), 10);
    var colIndex = parseInt(input.getAttribute('data-col'), 10);
    var value = (input.value || '').trim();
    var cur = getSelectedPast();
    if (cur && rowIndex >= 0 && rowIndex < cur.rows.length) {
      cur.rows[rowIndex][colIndex] = value;
      saveToStorage();
    }
    input.classList.toggle('cell-empty', !value);
    if (modifyColIndex >= 0) {
      updateModifyCellStyle(rowIndex);
    }
  }

  function updateModifyCellStyle(rowIndex) {
    var cur = getSelectedPast();
    if (!cur || confirmColIndex < 0 || modifyColIndex < 0) return;
    var confirmVal = getCell(cur.rows[rowIndex], confirmColIndex);
    var tr = tableBody.querySelector('tr[data-row-index="' + rowIndex + '"]');
    if (!tr) return;
    var modifyInput = tr.querySelector('input[data-col="' + modifyColIndex + '"]');
    if (!modifyInput) return;
    modifyInput.classList.toggle('cell-empty', shouldBeBeigeForModify(confirmVal));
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
    var cur = getSelectedPast();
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
    var cur = getSelectedPast();
    if (cur && rowIndex >= 0 && rowIndex < cur.rows.length) {
      cur.rows[rowIndex][colIndex] = value;
      saveToStorage();
    }
    input.classList.toggle('cell-empty', !value);
  }

  function applyFilters() {
    var cur = getSelectedPast();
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
    var cur = getSelectedPast();
    if (!cur) return;
    var visible = tableBody.querySelectorAll('tr:not([style*="display: none"])').length;
    var total = cur.rows.length;
    recordCount.textContent = '표시: ' + visible + ' / 전체: ' + total + '건';
  }

  document.addEventListener('mouseup', function () {
    isConfirmSelecting = false;
  });

  exportBtn.addEventListener('click', function () {
    var cur = getSelectedPast();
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
    if (!stored || !Array.isArray(stored.datasets)) {
      pastEmptyState.classList.remove('hidden');
      tableSection.classList.add('hidden');
      return;
    }
    datasets = stored.datasets;
    pastDatasets = datasets.slice(1);
    pastSelectedId = stored.pastSelectedId || (pastDatasets[0] && pastDatasets[0].id);

    if (pastDatasets.length === 0) {
      pastEmptyState.classList.remove('hidden');
      tableSection.classList.add('hidden');
      sidebar.classList.add('hidden');
      return;
    }
    sidebar.classList.remove('hidden');
    renderSidebar();
    renderTable();
  })();
})();
