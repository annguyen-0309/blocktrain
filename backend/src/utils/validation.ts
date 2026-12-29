import { BlockData, Stage } from '../types';

export interface ValidationResult { valid: boolean; message?: string; }

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const forbiddenKeys = new Set(['__proto__', 'prototype', 'constructor']);

function validateObjectShape(value: unknown): ValidationResult {
  if (!isObject(value) || Object.keys(value).length === 0 || Object.keys(value).length > 30) {
    return { valid: false, message: 'data must be a non-empty object with at most 30 fields.' };
  }
  for (const [key, item] of Object.entries(value)) {
    if (!key.trim() || key.length > 100 || forbiddenKeys.has(key)) {
      return { valid: false, message: 'Invalid data field name.' };
    }
    if (typeof item === 'string' && item.length > 500) {
      return { valid: false, message: `Field ${key} must not exceed 500 characters.` };
    }
    if (typeof item === 'number' && !Number.isFinite(item)) {
      return { valid: false, message: `Field ${key} must be a finite number.` };
    }
    if (item !== null && typeof item === 'object') {
      return { valid: false, message: `Field ${key} must be a scalar value.` };
    }
  }
  return { valid: true };
}

function hasValue(data: BlockData, key: string): boolean {
  const value = data[key];
  return value !== undefined && value !== null && String(value).trim().length > 0;
}

export const defaultWorkflow = ['GIEO_TRONG', 'THU_HOACH', 'DONG_GOI', 'PHAN_PHOI'];

export function validateWorkflow(value: unknown): ValidationResult {
  if (value === undefined) return { valid: true };
  if (!Array.isArray(value) || value.length < 1 || value.length > 20) return { valid: false, message: 'workflow phải có từ 1 đến 20 chặng.' };
  const normalized = value.map((item) => typeof item === 'string' ? item.trim() : '');
  if (normalized.some((item) => !item || item.length > 80)) return { valid: false, message: 'Tên chặng phải là chuỗi 1-80 ký tự.' };
  if (new Set(normalized.map((item) => item.toUpperCase())).size !== normalized.length) return { valid: false, message: 'workflow không được có chặng trùng nhau.' };
  return { valid: true };
}

export function validateBatchInput(batchCode: unknown, productName: unknown, data: unknown, workflow?: unknown): ValidationResult {
  if (typeof batchCode !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{2,30}$/.test(batchCode.trim())) {
    return { valid: false, message: 'batchCode phải dài 3-31 ký tự, chỉ gồm chữ, số, dấu gạch ngang hoặc gạch dưới.' };
  }
  if (typeof productName !== 'string' || productName.trim().length < 2 || productName.trim().length > 120) {
    return { valid: false, message: 'productName phải dài từ 2 đến 120 ký tự.' };
  }
  const workflowValidation = validateWorkflow(workflow);
  if (!workflowValidation.valid) return workflowValidation;
  const firstStage = Array.isArray(workflow) && typeof workflow[0] === 'string' ? workflow[0] : 'GIEO_TRONG';
  return validateStageData(firstStage, data);
}

export function validateStageData(stage: Stage, value: unknown): ValidationResult {
  const shape = validateObjectShape(value);
  if (!shape.valid) return shape;
  if (!isObject(value) || Object.keys(value).length === 0 || Object.keys(value).length > 30) {
    return { valid: false, message: 'data phải là object có từ 1 đến 30 trường.' };
  }
  const required: Record<string, string[]> = {
    GIEO_TRONG: ['Giống cây', 'Mã vùng trồng', 'Tên trang trại', 'Ngày xuống giống', 'Chứng nhận VietGAP'],
    THU_HOACH: ['Ngày thu hoạch', 'Sản lượng (kg)', 'Kết quả kiểm nghiệm dư lượng thuốc BVTV', 'Tên đơn vị thu hoạch'],
    DONG_GOI: ['Cơ sở đóng gói', 'Quy cách đóng gói', 'Ngày đóng gói', 'Hạn sử dụng', 'Nhiệt độ kho lạnh'],
    PHAN_PHOI: ['Đơn vị vận chuyển', 'Biển số xe', 'Nhiệt độ vận chuyển trung bình', 'Siêu thị/Điểm bán lên kệ'],
  };
  const missing = (required[stage] || []).filter((key) => !hasValue(value, key));
  if (missing.length) return { valid: false, message: `Thiếu trường bắt buộc: ${missing.join(', ')}.` };
  for (const key of Object.keys(value)) {
    const item = value[key];
    if (typeof item === 'string' && item.length > 500) return { valid: false, message: `Trường ${key} không được vượt quá 500 ký tự.` };
  }
  const numericKeys = ['Sản lượng (kg)', 'Nhiệt độ kho lạnh', 'Nhiệt độ vận chuyển trung bình'];
  for (const key of numericKeys) {
    if (key in value && !Number.isFinite(Number(value[key]))) return { valid: false, message: `${key} phải là số.` };
  }
  const dateKeys = Object.keys(value).filter((key) => key.includes('Ngày') || key.includes('Hạn sử dụng'));
  for (const key of dateKeys) {
    if (Number.isNaN(Date.parse(String(value[key])))) return { valid: false, message: `${key} không phải ngày hợp lệ.` };
  }
  if (stage === 'THU_HOACH' && !['Đạt', 'Không đạt'].includes(String(value['Kết quả kiểm nghiệm dư lượng thuốc BVTV']))) {
    return { valid: false, message: 'Kết quả kiểm nghiệm phải là Đạt hoặc Không đạt.' };
  }
  return { valid: true };
}

export function validateTamperData(value: unknown): ValidationResult {
  const shape = validateObjectShape(value);
  if (!shape.valid) return shape;
  if (!isObject(value) || Object.keys(value).length === 0) return { valid: false, message: 'data giả lập phải là object không rỗng.' };
  return { valid: true };
}
