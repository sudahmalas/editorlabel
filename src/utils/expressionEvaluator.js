/**
 * Evaluator ekspresi dinamis aman (tanpa eval) untuk Editor Label.
 * Sinkron dengan LabelExpressionEvaluator di backend PHP:
 *  - Ternary kondisional: `cond ? "A" : "B"` maupun `cond ?? "A" : "B"` (termasuk nested)
 *  - Operator perbandingan: `===`, `!==`, `==`, `!=`, `>=`, `<=`, `>`, `<`
 *  - Operator logika pada kondisi: `&&`, `||`, `!` serta `( ... )`
 *  - Fallback berantai: `field_a || field_b || "Default"` serta `field ?? "Default"`
 */

const MAX_DEPTH = 12

export function isConditionalExpression(expr) {
  return splitTopLevelTernary(String(expr || '').trim()) !== null
}

export function extractExpressionFields(expr) {
  const clean = String(expr || '').trim().replace(/^\{|\}$/g, '')
  if (!clean) return []

  const fields = []
  let inQuote = null

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (inQuote) {
      if (ch === '\\' && i + 1 < clean.length) {
        i++
        continue
      }
      if (ch === inQuote) inQuote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch
      continue
    }
    if (/[A-Za-z_]/.test(ch)) {
      let end = i + 1
      while (end < clean.length && /[A-Za-z0-9_.]/.test(clean[end])) end++
      const token = clean.slice(i, end)
      const lower = token.toLowerCase()
      if (!['true', 'false', 'null'].includes(lower) && !fields.includes(token)) {
        fields.push(token)
      }
      i = end - 1
    }
  }

  return fields
}

export function evaluateLabelExpression(expr, resolveField, depth = 0) {
  if (depth > MAX_DEPTH) return ''

  const clean = stripOuterParens(String(expr || '').trim().replace(/^\{|\}$/g, ''))
  if (!clean) return ''

  const literal = parseQuotedLiteral(clean)
  if (literal !== null) return literal

  const ternary = splitTopLevelTernary(clean)
  if (ternary) {
    const [condStr, trueExpr, falseExpr] = ternary
    const branch = evaluateCondition(condStr, resolveField, depth + 1) ? trueExpr : falseExpr
    return evaluateLabelExpression(branch, resolveField, depth + 1)
  }

  const fallbackParts = splitTopLevelOperators(clean, ['||', '??'])
  if (fallbackParts.length > 1) {
    for (const part of fallbackParts) {
      const val = evaluateLabelExpression(part.expr, resolveField, depth + 1)
      if (String(val).trim() !== '') return val
    }
    return ''
  }

  if (findTopLevelComparison(clean)) {
    return evaluateCondition(clean, resolveField, depth + 1) ? 'true' : 'false'
  }

  const lower = clean.toLowerCase()
  if (lower === 'null') return ''
  if (lower === 'true' || lower === 'false' || isNumericStr(clean)) return clean

  return String(resolveField(clean) ?? '')
}

function evaluateCondition(condStr, resolveField, depth) {
  if (depth > MAX_DEPTH) return false
  const clean = stripOuterParens(String(condStr || '').trim())
  if (!clean) return false

  const orParts = splitTopLevelOperators(clean, ['||'])
  if (orParts.length > 1) {
    return orParts.some((p) => evaluateCondition(p.expr, resolveField, depth + 1))
  }

  const andParts = splitTopLevelOperators(clean, ['&&'])
  if (andParts.length > 1) {
    return andParts.every((p) => evaluateCondition(p.expr, resolveField, depth + 1))
  }

  if (clean.startsWith('!') && !clean.startsWith('!=')) {
    return !evaluateCondition(clean.slice(1), resolveField, depth + 1)
  }

  const cmp = findTopLevelComparison(clean)
  if (cmp) {
    const [leftRaw, op, rightRaw] = cmp
    const leftVal = resolveOperand(leftRaw, resolveField, false)
    const rightVal = resolveOperand(rightRaw, resolveField, true)
    return compareValues(leftVal, op, rightVal)
  }

  return isTruthy(resolveOperand(clean, resolveField, false))
}

function resolveOperand(raw, resolveField, allowBarewordFallback) {
  const clean = stripOuterParens(String(raw || '').trim())
  if (!clean) return ''

  const literal = parseQuotedLiteral(clean)
  if (literal !== null) return literal

  const lower = clean.toLowerCase()
  if (lower === 'null') return ''
  if (lower === 'true' || lower === 'false' || isNumericStr(clean)) return clean

  const resolved = String(resolveField(clean) ?? '').trim()
  if (resolved !== '') return resolved

  if (allowBarewordFallback && /^[A-Za-z0-9_-]+$/.test(clean)) {
    return clean
  }

  return ''
}

function compareValues(left, op, right) {
  const l = String(left ?? '').trim()
  const r = String(right ?? '').trim()
  const bothNum = isNumericStr(l) && isNumericStr(r)

  switch (op) {
    case '===':
      return l === r
    case '!==':
      return l !== r
    case '==':
      return bothNum ? Number(l) === Number(r) : l === r
    case '!=':
      return bothNum ? Number(l) !== Number(r) : l !== r
    case '>':
      return bothNum ? Number(l) > Number(r) : l > r
    case '<':
      return bothNum ? Number(l) < Number(r) : l < r
    case '>=':
      return bothNum ? Number(l) >= Number(r) : l >= r
    case '<=':
      return bothNum ? Number(l) <= Number(r) : l <= r
    default:
      return false
  }
}

function isTruthy(val) {
  const norm = String(val ?? '').trim().toLowerCase()
  return norm !== '' && norm !== '0' && norm !== 'false' && norm !== 'null'
}

function isNumericStr(v) {
  return /^-?\d+(?:\.\d+)?$/.test(String(v ?? '').trim())
}

function splitTopLevelTernary(expr) {
  let inQuote = null
  let parenDepth = 0
  let ternaryDepth = 0
  let questionPos = -1
  let questionLen = 1

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i]
    if (inQuote) {
      if (ch === '\\' && i + 1 < expr.length) {
        i++
        continue
      }
      if (ch === inQuote) inQuote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch
      continue
    }
    if (ch === '(') {
      parenDepth++
      continue
    }
    if (ch === ')' && parenDepth > 0) {
      parenDepth--
      continue
    }
    if (parenDepth !== 0) continue

    if (ch === '?') {
      const opLen = expr[i + 1] === '?' ? 2 : 1
      if (ternaryDepth === 0) {
        questionPos = i
        questionLen = opLen
      }
      ternaryDepth++
      if (opLen === 2) i++
      continue
    }

    if (ch === ':' && ternaryDepth > 0) {
      ternaryDepth--
      if (ternaryDepth === 0) {
        const cond = expr.slice(0, questionPos).trim()
        const truePart = expr.slice(questionPos + questionLen, i).trim()
        const falsePart = expr.slice(i + 1).trim()
        if (cond && truePart) return [cond, truePart, falsePart]
        return null
      }
    }
  }

  return null
}

function splitTopLevelOperators(expr, operators) {
  let inQuote = null
  let parenDepth = 0
  let lastSplit = 0
  let lastOp = null
  const parts = []

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i]
    if (inQuote) {
      if (ch === '\\' && i + 1 < expr.length) {
        i++
        continue
      }
      if (ch === inQuote) inQuote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch
      continue
    }
    if (ch === '(') {
      parenDepth++
      continue
    }
    if (ch === ')' && parenDepth > 0) {
      parenDepth--
      continue
    }
    if (parenDepth !== 0) continue

    for (const op of operators) {
      if (expr.slice(i, i + op.length) === op) {
        parts.push({ op: lastOp, expr: expr.slice(lastSplit, i).trim() })
        lastOp = op
        i += op.length - 1
        lastSplit = i + 1
        break
      }
    }
  }

  parts.push({ op: lastOp, expr: expr.slice(lastSplit).trim() })
  return parts
}

function findTopLevelComparison(expr) {
  const ops = ['===', '!==', '==', '!=', '>=', '<=', '>', '<']
  let inQuote = null
  let parenDepth = 0

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i]
    if (inQuote) {
      if (ch === '\\' && i + 1 < expr.length) {
        i++
        continue
      }
      if (ch === inQuote) inQuote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch
      continue
    }
    if (ch === '(') {
      parenDepth++
      continue
    }
    if (ch === ')' && parenDepth > 0) {
      parenDepth--
      continue
    }
    if (parenDepth !== 0) continue

    for (const op of ops) {
      if (expr.slice(i, i + op.length) === op) {
        const left = expr.slice(0, i).trim()
        const right = expr.slice(i + op.length).trim()
        if (left && right) return [left, op, right]
      }
    }
  }

  return null
}

function stripOuterParens(expr) {
  let clean = expr.trim()
  while (clean.length >= 2 && clean.startsWith('(') && clean.endsWith(')')) {
    let inQuote = null
    let depth = 0
    let wrapsAll = true

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i]
      if (inQuote) {
        if (ch === '\\' && i + 1 < clean.length) {
          i++
          continue
        }
        if (ch === inQuote) inQuote = null
        continue
      }
      if (ch === '"' || ch === "'") {
        inQuote = ch
        continue
      }
      if (ch === '(') depth++
      else if (ch === ')') {
        depth--
        if (depth === 0 && i < clean.length - 1) {
          wrapsAll = false
          break
        }
      }
    }

    if (!wrapsAll || depth !== 0) break
    clean = clean.slice(1, -1).trim()
  }
  return clean
}

function parseQuotedLiteral(expr) {
  if (expr.length < 2) return null
  const q = expr[0]
  if ((q !== '"' && q !== "'") || expr[expr.length - 1] !== q) return null

  for (let i = 1; i < expr.length - 1; i++) {
    if (expr[i] === '\\' && i + 1 < expr.length - 1) {
      i++
      continue
    }
    if (expr[i] === q) return null
  }

  return expr.slice(1, -1).replace(/\\(["'\\])/g, '$1')
}
