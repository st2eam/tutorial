import type { z } from 'zod'
import { GenerationError } from './schema'

type IssuePath = (string | number)[]
export type ModelValidationIssue = { path: IssuePath; message: string }

export class ModelOutputError extends GenerationError {
  constructor(readonly issues: ModelValidationIssue[], readonly attempts = 1) {
    super('invalid_result')
  }
}

const MAX_ISSUES = 6

function describeIssue(issue: z.ZodIssue) {
  switch (issue.code) {
    case 'custom': return issue.message // Cross-field rules in RoadmapSchema use fixed messages.
    case 'invalid_type': {
      const names: Record<string, string> = { string: '文本', boolean: '布尔值（true 或 false）', array: '数组', object: '对象' }
      return `缺失或类型不正确，应为${names[issue.expected] ?? '该字段约定的类型'}。`
    }
    case 'invalid_format': return 'ID 必须由小写字母、数字或连字符组成，以字母或数字开头，最多 40 个字符。'
    case 'too_small': return issue.origin === 'string'
      ? '不能为空或仅包含空白。' : `至少需要 ${issue.minimum} 项。`
    case 'too_big': return `最多允许 ${issue.maximum} ${issue.origin === 'string' ? '个字符' : '项'}。`
    case 'unrecognized_keys': return '包含未定义的字段，请只保留结构中约定的字段。'
    default: return '不符合该字段的数据要求。'
  }
}

export function describeModelIssues(issues: readonly z.ZodIssue[]): ModelValidationIssue[] {
  // Do not reflect arbitrary output, unknown keys, response bodies or reasoning
  // into either the next prompt or the interface.
  const result: ModelValidationIssue[] = []
  for (const issue of issues) {
    const path = issue.path.filter((part): part is string | number => typeof part === 'string' || typeof part === 'number')
    const message = describeIssue(issue)
    result.push({ path, message })
    if (result.length >= MAX_ISSUES) break
  }
  return result
}

const fieldNames: Record<string, string> = {
  title: '名称', goal: '学习目标', stages: '阶段', levels: '等级', modules: '模块', topics: '主题',
  id: 'ID', outcome: '学习成果', exercise: '练习', success: '完成标准', review: '复习',
  optional: '是否选修', prerequisites: '先修', resources: '学习资料', sourceId: '来源 ID',
  sources: '来源', use: '资料用途', label: '主题名称', detail: '主题内容',
}

export function modelIssueLocation(path: IssuePath) {
  const parts: string[] = []
  for (let i = 0; i < path.length; i++) {
    const part = path[i]
    const index = path[i + 1]
    if (typeof part !== 'string') continue
    const label = fieldNames[part] ?? part
    if (typeof index === 'number') {
      parts.push(`${label} ${index + 1}`)
      i++
    } else parts.push(label)
  }
  return parts.join(' › ') || '路线输出'
}
