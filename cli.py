# -*- coding: UTF-8 -*-
"""
急救处置指导专家系统 — Python 命令行交互入口
用法：python3 cli.py
⚠️ 强免责声明：仅供急救知识科普，不能替代专业医疗救助，紧急情况立即拨打 120。
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kb import build_emergency_kb, export_kb, plan, DISCLAIMER  # noqa: E402


OPTION_SETS = {
    "紧急情况类型": ["烫伤", "割伤", "骨折", "噎食窒息", "中暑", "触电", "溺水", "鼻出血", "扭伤", "低血糖", "过敏休克", "心脏骤停", "昏迷"],
    "意识状态": ["清醒", "模糊", "昏迷"],
    "呼吸状态": ["正常", "困难", "停止"],
    "出血情况": ["无", "少量", "大量"],
    "环境": ["家中", "户外", "水中", "公共场所", "工厂工地"],
    "可用物资": ["纱布", "绷带", "冰袋", "夹板", "AED", "急救包", "无"],
}
MULTI = {"可用物资"}


def choose(title, options, multi=False):
    print(f"\n【{title}】")
    for i, opt in enumerate(options, 1):
        print(f"  {i:>2}. {opt}")
    raw = input("请输入序号（多选以空格分隔，直接回车跳过）: ").strip()
    if not raw:
        return [] if multi else None
    picked = []
    for token in raw.split():
        if token.isdigit() and 1 <= int(token) <= len(options):
            picked.append(options[int(token) - 1])
    if multi:
        return picked
    return picked[0] if picked else None


def main():
    export_kb()
    kb = build_emergency_kb()
    print("=" * 62)
    print("🚑  急救处置指导专家系统  v2.1")
    print(f"    已加载 {len(kb)} 条规则 · MYCIN CF 不确定性推理")
    print("=" * 62)
    print(DISCLAIMER)
    print("=" * 62)

    facts = {}
    for key, options in OPTION_SETS.items():
        val = choose(key, options, multi=(key in MULTI))
        if val:
            facts[key] = val
        elif key in MULTI:
            facts[key] = []

    egg = input("\n神秘暗号（可选，输入后有惊喜）: ").strip()
    if egg:
        facts["彩蛋关键词"] = egg

    print("\n正在推理 ...")
    result = plan(facts, verbose=True)

    print("\n【汇总】")
    print("  紧急程度分级:", len(result["levels"]), " 处置步骤:", len(result["advice"]))
    print("  规则总数:", result["kb_size"])
    print("\n" + DISCLAIMER)


if __name__ == "__main__":
    main()
