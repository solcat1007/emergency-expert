/* ===================================================================
 * SOLCAT Expert Engine — 浏览器版专家系统推理内核 v2.1
 * 忠实移植自 Python core.py：正向链/反向链、MYCIN CF、冲突消解、解释追踪
 * 零依赖，可直接 <script src> 或内联。全局导出 ExpertEngine / EE。
 * =================================================================== */
(function (global) {
  'use strict';

  // ---------- CF 代数（MYCIN）----------
  const CF = {
    combine(a, b) {
      if (a >= 0 && b >= 0) return a + b - a * b;
      if (a < 0 && b < 0) return a + b + a * b;
      const denom = 1 - Math.min(Math.abs(a), Math.abs(b));
      return denom === 0 ? 0 : (a + b) / denom;
    },
    repeat(cf, n) {
      // n 条独立证据支持同一结论
      let r = 0;
      for (let i = 0; i < n; i++) r = CF.combine(r, cf);
      return r;
    },
    conjunction(...cfs) { return cfs.length ? Math.min(...cfs) : 0; },
    disjunction(...cfs) { return cfs.length ? Math.max(...cfs) : 0; }
  };

  // ---------- 操作符 ----------
  const OP = {
    EQ: '==', NE: '!=', GT: '>', GE: '>=', LT: '<', LE: '<=',
    IN: 'in', CONTAINS: 'contains', MATCH: 'match', TRUE: 'true'
  };

  function compareOp(v, op, target) {
    try {
      switch (op) {
        case OP.EQ: return v === target;
        case OP.NE: return v !== target;
        case OP.GT: return v > target;
        case OP.GE: return v >= target;
        case OP.LT: return v < target;
        case OP.LE: return v <= target;
        case OP.IN: return Array.isArray(target) && target.includes(v);
        case OP.CONTAINS: return (typeof v === 'string' || Array.isArray(v)) && v.includes(target);
        case OP.MATCH: return new RegExp(target).test(String(v));
        case OP.TRUE: return !!v;
        default: return v === target;
      }
    } catch (e) { return false; }
  }

  // ---------- Fact ----------
  class Fact {
    constructor(key, value = true, cf = 1.0, source = 'user') {
      this.key = key;
      this.value = value;
      this.cf = Math.max(-1, Math.min(1, Number(cf)));
      this.source = source;
      this.timestamp = Date.now();
    }
    condition(key, op, target) { return this.key === key && compareOp(this.value, op, target); }
  }

  // ---------- Condition / Action / Rule ----------
  // cond(key, op, value, {required, negate})  —— op 用 OP 常量或字符串
  function cond(key, op, value, opt = {}) {
    return { key, op: op || OP.EQ, value: value === undefined ? true : value,
             required: opt.required !== false, negate: !!opt.negate };
  }
  function act(key, value = true, cf = 1.0, type = 'assert') {
    return { key, value, cf, type };
  }
  // rule(id, name, conditions, actions, {cf, priority, desc, tags})
  function rule(id, name, conditions, actions, opt = {}) {
    return { id, name: name || '', conditions, actions,
             cf: opt.cf === undefined ? 1.0 : opt.cf,
             priority: opt.priority || 0, description: opt.desc || '',
             tags: opt.tags || [], enabled: opt.enabled !== false,
             _sigs: new Set() };
  }

  function condEvaluate(c, facts) {
    let best = 0;
    for (const f of facts) {
      if (f.condition(c.key, c.op, c.value)) {
        const hit = Math.abs(f.cf);
        if (hit > best) best = hit;
      }
    }
    let ok = best > 0;
    if (c.negate) ok = !ok;
    return [ok, ok ? best : 0];
  }

  function ruleEvaluate(r, facts) {
    const cfs = [];
    for (const c of r.conditions) {
      const [ok, cf] = condEvaluate(c, facts);
      if (c.required && !ok) return [false, 0];
      if (ok) cfs.push(cf);
    }
    return cfs.length ? [true, Math.min(...cfs)] : [false, 0];
  }

  // ---------- Explanation ----------
  class Explanation {
    constructor() { this.steps = []; this._n = 0; }
    log(kind, message, ruleId = null, detail = {}) {
      this.steps.push({ step: ++this._n, kind, rule_id: ruleId, message, detail, timestamp: Date.now() });
    }
    why(key) {
      const out = [`=== 为什么得到「${key}」 ===`];
      const hits = this.steps.filter(s => s.message.includes(key) || JSON.stringify(s.detail).includes(key));
      if (!hits.length) return out.concat(['  (无相关步骤)']);
      return out.concat(hits.map(s => `  步骤${s.step} [${s.kind}] ${s.message}`));
    }
    how(ruleId) {
      const out = [`=== 规则 ${ruleId} 触发记录 ===`];
      const hits = this.steps.filter(s => s.rule_id === ruleId);
      return out.concat(hits.length ? hits.map(s => `  步骤${s.step} ${s.message}`) : ['  (未触发)']);
    }
    timeline() { return this.steps.map(s => `${String(s.step).padStart(3)}. [${s.kind.padEnd(8)}] ${s.message}`); }
  }

  // ---------- KnowledgeBase ----------
  class KnowledgeBase {
    constructor(name = '未命名知识库', description = '') {
      this.name = name; this.description = description;
      this.version = '2.1'; this.author = 'SOLCAT Expert Systems Lab';
      this.rules = []; this.egg = null; this.meta = {};
    }
    add(r) { this.rules.push(r); return this; }
    get length() { return this.rules.length; }
    toJSON() {
      return JSON.stringify({
        name: this.name, description: this.description, version: this.version,
        author: this.author, egg: this.egg, meta: this.meta,
        rules: this.rules.map(r => ({
          id: r.id, name: r.name, cf: r.cf, priority: r.priority,
          description: r.description, tags: r.tags, enabled: r.enabled,
          conditions: r.conditions, actions: r.actions
        }))
      }, null, 2);
    }
    static fromJSON(s) {
      const d = typeof s === 'string' ? JSON.parse(s) : s;
      const kb = new KnowledgeBase(d.name, d.description);
      kb.version = d.version || '2.1'; kb.author = d.author || '';
      kb.egg = d.egg || null; kb.meta = d.meta || {};
      (d.rules || []).forEach(r => kb.add(rule(r.id, r.name, r.conditions || [], r.actions || [], r)));
      return kb;
    }
  }

  // ---------- InferenceEngine ----------
  class InferenceEngine {
    constructor(kb = new KnowledgeBase(), opt = {}) {
      this.kb = kb;
      this.strategy = opt.strategy || 'priority'; // priority/recency/specificity/random
      this.maxIterations = opt.maxIterations || 100;
      this.explanation = new Explanation();
      this.reset();
    }
    reset() {
      this.explanation = new Explanation();
      this.kb.rules.forEach(r => r._sigs = new Set());
    }
    _assert(wm, fact, source) {
      const key = fact.key;
      if (!wm.has(key)) {
        const f = new Fact(key, fact.value, fact.cf, source || fact.source || 'user');
        wm.set(key, f);
        this.explanation.log('assert', `写入事实「${key}」= ${JSON.stringify(f.value)} (CF=${f.cf.toFixed(2)})`, null, { key, value: f.value, cf: f.cf });
        return true;
      }
      const old = wm.get(key);
      // 同值：合并 CF；不同值：CF 高者覆盖
      if (JSON.stringify(old.value) === JSON.stringify(fact.value)) {
        const merged = CF.combine(old.cf, fact.cf);
        const changed = Math.abs(merged - old.cf) > 1e-6;
        old.cf = merged;
        if (changed) this.explanation.log('merge', `合并证据「${key}」CF→${merged.toFixed(2)}`, null, { key, cf: merged });
        return changed;
      }
      if (fact.cf > old.cf) {
        wm.set(key, new Fact(key, fact.value, fact.cf, source || fact.source || 'rule'));
        this.explanation.log('override', `事实「${key}」被更高置信度结论覆盖`, null, { key, cf: fact.cf });
        return true;
      }
      return false;
    }
    _signature(r, wm) {
      return r.conditions.map(c => {
        const f = wm.get(c.key);
        return f ? `${c.key}:${JSON.stringify(f.value)}` : `${c.key}:none`;
      }).join('|');
    }
    _score(r, wm, condCf, it) {
      switch (this.strategy) {
        case 'specificity': return r.conditions.length * 100 + condCf;
        case 'recency': {
          const f = wm.get(r.conditions[0] && r.conditions[0].key);
          return f ? f.timestamp : it;
        }
        case 'random': return Math.random();
        default: return (r.priority || 0) * 1000 + condCf * 10 + (100 - it);
      }
    }
    _fire(r, condCf, wm, it) {
      this.explanation.log('fire', `触发规则 [${r.id}] ${r.name} (条件CF=${condCf.toFixed(2)})`, r.id, { rule: r.id });
      let produced = false;
      for (const a of r.actions) {
        const strength = Math.min(Math.abs(condCf), 1) * Math.abs(r.cf) * Math.abs(a.cf === undefined ? 1 : a.cf);
        if (a.type === 'recommend' || a.type === 'advice') {
          // 建议类：追加而非覆盖
          const recKey = `${a.key}#${r.id}`;
          if (this._assert(wm, new Fact(recKey, a.value, strength, 'rule:' + r.id), 'rule')) produced = true;
        } else {
          if (this._assert(wm, new Fact(a.key, a.value, strength, 'rule:' + r.id), 'rule')) produced = true;
        }
      }
      return produced;
    }
    forward(facts = [], goalKey = null) {
      this.reset();
      const wm = new Map();
      (facts || []).forEach(f => this._assert(wm, f instanceof Fact ? f : new Fact(f.key, f.value, f.cf, f.source), 'user'));
      this.explanation.log('start', `正向链推理开始（初始事实 ${wm.size}，规则 ${this.kb.rules.length}，策略 ${this.strategy}）`);
      for (let it = 1; it <= this.maxIterations; it++) {
        const agenda = [];
        for (const r of this.kb.rules) {
          if (!r.enabled) continue;
          const [ok, condCf] = ruleEvaluate(r, Array.from(wm.values()));
          if (!ok || condCf <= 0) continue;
          const sig = this._signature(r, wm);
          if (r._sigs.has(sig)) continue;
          agenda.push([this._score(r, wm, condCf, it), r, condCf]);
        }
        if (!agenda.length) { this.explanation.log('stop', `第 ${it} 轮：无可触发规则，推理结束`); break; }
        agenda.sort((a, b) => b[0] - a[0]);
        const [, r, condCf] = agenda[0];
        r._sigs.add(this._signature(r, wm));
        const produced = this._fire(r, condCf, wm, it);
        if (!produced) { this.explanation.log('stop', '无新结论，推理收敛'); break; }
        if (goalKey && wm.has(goalKey)) { this.explanation.log('goal', `目标「${goalKey}」已达成`); break; }
      }
      return wm;
    }
    backward(goal, facts = []) {
      this.reset();
      const wm = new Map();
      (facts || []).forEach(f => this._assert(wm, f instanceof Fact ? f : new Fact(f.key, f.value, f.cf, f.source), 'user'));
      const visited = new Set();
      const prove = (g, depth) => {
        if (depth > 30 || visited.has(g)) return false;
        visited.add(g);
        if (wm.has(g)) return true;
        // 找结论中含 goal 的规则
        for (const r of this.kb.rules) {
          const hit = r.actions.some(a => a.key === g);
          if (!hit) continue;
          const ok = r.conditions.every(c => prove(c.key, depth + 1) || wm.has(c.key));
          if (ok) {
            this.explanation.log('backward', `反向链证明「${g}」← 规则[${r.id}]`, r.id);
            this._fire(r, 1.0, wm, depth);
            return true;
          }
        }
        return false;
      };
      const result = prove(goal, 0);
      this.explanation.log('conclusion', `反向链目标「${goal}」${result ? '可证明' : '无法证明'}`);
      return { proved: result, wm };
    }
    // 便捷：把 Map 转成结论对象（按前缀分组）
    results(wm) {
      const out = {};
      for (const [k, f] of wm) {
        if (k.includes('#') && ['建议','advice','recommend','description'].some(x => k.includes(x))) continue;
        out[k] = { value: f.value, cf: Number(f.cf.toFixed(3)), source: f.source };
      }
      return out;
    }
    // 便捷：提取所有建议
    advice(wm) {
      const out = [];
      for (const [k, f] of wm) {
        if (k.startsWith('建议') || k.startsWith('advice') || k.startsWith('recommend')) {
          out.push({ text: f.value, cf: Number(f.cf.toFixed(3)) });
        }
      }
      return out.sort((a, b) => b.cf - a.cf);
    }
  }

  // ---------- 导出 ----------
  const API = { CF, OP, Fact, cond, act, rule, condEvaluate, ruleEvaluate,
                Explanation, KnowledgeBase, InferenceEngine, version: '2.1' };
  global.ExpertEngine = API;
  global.EE = API; // 短别名
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
