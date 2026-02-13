/**
 * R&D 통합유지보수 관리 - 공통 설정 및 유틸
 * 하드코딩된 값은 CONFIG에서만 변경하세요.
 */
(function (global) {
  'use strict';

  var CONFIG = {
    STORAGE_KEY: 'sw-management-data',
    /* 담당자 확인 컬럼: 헤더명에 아래 문자열이 포함되거나 정확히 일치하면 해당 컬럼으로 인식 */
    CONFIRM_COLUMN_KEYS: ['담당자 확인', '담당자 확인(사용/미사용/수정필요)'],
    /* 수정사항 컬럼: 헤더명이 정확히 일치하면 해당 컬럼으로 인식 */
    MODIFY_COLUMN_NAME: '수정사항',
    /* 담당자 확인이 아래 값일 때만 수정사항 셀 배경을 흰색, 그 외는 베이지 */
    CONFIRM_VALUES_WHITE: ['사용', '미사용'],
    /* UI 문자열 */
    EMPTY_HEADER_LABEL: '(빈 컬럼)',
    FILTER_PLACEHOLDER: '필터',
    COPY_BUTTON_LABEL: '복사',
    CLASS_EDITABLE: 'editable-cell',
    CLASS_VALUE_CELL: 'value-cell',
    CLASS_CELL_VALUE: 'cell-value',
    CLASS_COPY_BTN: 'btn-copy-cell',
    CLASS_CONFIRM_INPUT: 'confirm-input',
    CLASS_CELL_EMPTY: 'cell-empty',
    CLASS_FILTER_ROW: 'filter-row',
    CLASS_TH_TEXT: 'th-text',
    CLASS_FILTER_INPUT: 'filter-input'
  };

  function getCell(row, colIndex) {
    return row[colIndex] != null ? String(row[colIndex]) : '';
  }

  function copyFallback(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch (e) {}
    document.body.removeChild(ta);
  }

  function copyToClipboard(text, fallback) {
    fallback = fallback || copyFallback;
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(function () { fallback(text); });
    } else {
      fallback(text);
    }
  }

  function isConfirmColumn(name) {
    if (!name) return false;
    var n = String(name).trim();
    var keys = CONFIG.CONFIRM_COLUMN_KEYS;
    for (var i = 0; i < keys.length; i++) {
      if (n.indexOf(keys[i]) !== -1 || n === keys[i]) return true;
    }
    return false;
  }

  function isModifyColumn(name) {
    if (!name) return false;
    return String(name).trim() === CONFIG.MODIFY_COLUMN_NAME;
  }

  function shouldBeBeigeForModify(confirmVal) {
    confirmVal = (confirmVal || '').trim();
    var white = CONFIG.CONFIRM_VALUES_WHITE;
    for (var i = 0; i < white.length; i++) {
      if (confirmVal === white[i]) return false;
    }
    return true;
  }

  function findColumnIndices(headers) {
    var confirmColIndex = -1;
    var modifyColIndex = -1;
    for (var j = 0; j < headers.length; j++) {
      if (isConfirmColumn(headers[j])) confirmColIndex = j;
      if (isModifyColumn(headers[j])) modifyColIndex = j;
    }
    return { confirmColIndex: confirmColIndex, modifyColIndex: modifyColIndex };
  }

  function createValueCell(value) {
    var td = document.createElement('td');
    td.classList.add(CONFIG.CLASS_VALUE_CELL);
    var wrap = document.createElement('div');
    wrap.className = 'cell-value-wrap';
    var span = document.createElement('span');
    span.className = CONFIG.CLASS_CELL_VALUE;
    span.textContent = value;
    wrap.appendChild(span);
    td.appendChild(wrap);
    return td;
  }

  function createConfirmInputCell(opts) {
    var td = document.createElement('td');
    td.classList.add(CONFIG.CLASS_EDITABLE);
    var input = document.createElement('input');
    input.type = 'text';
    input.value = opts.value;
    input.placeholder = opts.placeholder || '';
    input.setAttribute('data-row', opts.rowIndex);
    input.setAttribute('data-col', opts.colIndex);
    input.className = CONFIG.CLASS_CONFIRM_INPUT + (!opts.value ? ' ' + CONFIG.CLASS_CELL_EMPTY : '');
    if (opts.onChange) input.addEventListener('change', opts.onChange);
    if (opts.onBlur) input.addEventListener('blur', opts.onBlur);
    if (opts.onInput) input.addEventListener('input', opts.onInput);
    if (opts.onPaste) input.addEventListener('paste', opts.onPaste);
    if (opts.onMouseDown) input.addEventListener('mousedown', opts.onMouseDown);
    if (opts.onMouseEnter) input.addEventListener('mouseenter', opts.onMouseEnter);
    td.appendChild(input);
    return td;
  }

  function createModifyInputCell(opts) {
    var td = document.createElement('td');
    td.classList.add(CONFIG.CLASS_EDITABLE);
    var input = document.createElement('input');
    input.type = 'text';
    input.value = opts.value;
    input.placeholder = opts.placeholder || '';
    input.setAttribute('data-row', opts.rowIndex);
    input.setAttribute('data-col', opts.colIndex);
    input.className = opts.isBeige ? CONFIG.CLASS_CELL_EMPTY : '';
    if (opts.onChange) input.addEventListener('change', opts.onChange);
    if (opts.onBlur) input.addEventListener('blur', opts.onBlur);
    if (opts.onInput) input.addEventListener('input', opts.onInput);
    td.appendChild(input);
    return td;
  }

  function createHeaderRow(headers) {
    var tr = document.createElement('tr');
    var label = CONFIG.EMPTY_HEADER_LABEL;
    headers.forEach(function (h, i) {
      var th = document.createElement('th');
      th.setAttribute('data-col', i);
      var span = document.createElement('span');
      span.className = CONFIG.CLASS_TH_TEXT;
      span.textContent = h || label;
      th.appendChild(span);
      tr.appendChild(th);
    });
    return tr;
  }

  function createFilterRow(headers, confirmColIndex, modifyColIndex) {
    var tr = document.createElement('tr');
    tr.className = CONFIG.CLASS_FILTER_ROW;
    headers.forEach(function (_, i) {
      var th = document.createElement('th');
      var input = document.createElement('input');
      input.type = 'text';
      input.placeholder = CONFIG.FILTER_PLACEHOLDER;
      input.setAttribute('data-filter-col', i);
      input.className = CONFIG.CLASS_FILTER_INPUT;
      th.appendChild(input);
      if (i === confirmColIndex || i === modifyColIndex) th.classList.add('sticky-col');
      tr.appendChild(th);
    });
    return tr;
  }

  global.SWCommon = {
    CONFIG: CONFIG,
    getCell: getCell,
    copyFallback: copyFallback,
    copyToClipboard: copyToClipboard,
    isConfirmColumn: isConfirmColumn,
    isModifyColumn: isModifyColumn,
    shouldBeBeigeForModify: shouldBeBeigeForModify,
    findColumnIndices: findColumnIndices,
    createValueCell: createValueCell,
    createConfirmInputCell: createConfirmInputCell,
    createModifyInputCell: createModifyInputCell,
    createHeaderRow: createHeaderRow,
    createFilterRow: createFilterRow
  };
})(typeof window !== 'undefined' ? window : this);
