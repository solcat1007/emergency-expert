# -*- coding: UTF-8 -*-
"""
急救处置指导专家系统 —— 领域知识库
==================================
复用 /workspace/newrepos/expert-system/engine/core.py 的推理内核。
事实：紧急情况类型 + 伤者状态(意识/呼吸/出血) + 环境 + 可用物资。
结论：紧急程度分级 + 置信度 + 按顺序处置步骤 + 何时拨打 120。
29 条产生式规则（27 常规 + 2 隐藏）。

⚠️ 强免责声明：仅供急救知识科普，不能替代专业医疗救助，紧急情况立即拨打 120。
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "expert-system", "engine"))
from core import KnowledgeBase, Rule, Condition, Action, Operator, Fact, InferenceEngine  # noqa: E402


EGG_SECRET = "solcat急救侠"
EGG_DEV = "开发者模式"
DISCLAIMER = (
    "⚠️ 强免责声明：本系统仅供急救知识科普与情景演练，不能替代专业医疗救助、诊断或治疗。"
    "真实紧急情况请立即拨打 120，并严格遵从急救人员与医生的指导。"
)


def build_emergency_kb() -> KnowledgeBase:
    kb = KnowledgeBase(
        "急救处置指导专家系统",
        "基于情况类型、意识、呼吸、出血、环境与物资，推理院前急救分级与处置步骤 —— 仅供科普，紧急情况立即拨打 120",
    )
    kb.version = "2.1"
    kb.author = "SOLCAT Expert Systems Lab"
    kb.meta = {"disclaimer": DISCLAIMER, "egg": EGG_SECRET}

    C = KnowledgeBase.condition
    A = KnowledgeBase.action
    O = Operator

    def r(rule_id, name, conds, acts, cf=0.9, priority=0, desc=""):
        kb.add(Rule(rule_id, name, conds, acts, cf=cf, priority=priority,
                    description=desc, tags={"急救", "院前处置"}))

    def typ(name):
        return C("紧急情况类型", O.EQ, name)

    def conscious(*names):
        return C("意识状态", O.IN, list(names))

    def breathing(*names):
        return C("呼吸状态", O.IN, list(names))

    def bleed(name):
        return C("出血情况", O.EQ, name)

    def env(*names):
        return C("环境", O.IN, list(names))

    def gear(name):
        return C("可用物资", O.CONTAINS, name)

    def level(name):
        return A("分级:" + name, name, 1.0, "assert")

    def advice(rule_id, text):
        return A("建议·" + rule_id, text, 1.0, "recommend")

    # ========== 烫伤 ==========
    r("EM-01", "小面积烫伤", [
        typ("烫伤"), conscious("清醒"),
    ], [
        level("中度（冷却处理后观察）"),
        advice("EM-01", "① 立即用流动冷水冲 15–20 分钟降温；② 小心脱去衣物，粘连处不要硬撕；③ 用干净纱布或保鲜膜轻轻覆盖；④ 不要涂牙膏、酱油或酒精。若起泡或面积扩大，及时就医。"),
    ], cf=0.90, priority=10)

    r("EM-02", "烫伤伴意识异常", [
        typ("烫伤"), conscious("模糊", "昏迷"),
    ], [
        level("危急（立即拨打 120）"),
        advice("EM-02", "① 立即拨打 120；② 在保证自身安全下用流动冷水持续降温；③ 不要撕脱粘连衣物、不要刺破水泡；④ 用干净布覆盖保暖，原地等待急救，不要自行 驾车 送医。"),
    ], cf=0.94, priority=15)

    r("EM-03", "工业/化学烫伤", [
        typ("烫伤"), env("工厂工地"),
    ], [
        level("紧急（尽快就医并拨打 120）"),
        advice("EM-03", "① 立即脱离热源/化学品，拨打 120；② 化学灼伤用大量流动清水冲洗至少 20 分钟（生石灰先扫粉再冲）；③ 保留化学品容器给医生；④ 不要擅自中和处理。"),
    ], cf=0.92, priority=14)

    # ========== 割伤 ==========
    r("EM-04", "少量出血割伤", [
        typ("割伤"), bleed("少量"),
    ], [
        level("轻度（自行处理后观察）"),
        advice("EM-04", "① 用清水冲洗伤口；② 用干净纱布直接压迫至止血；③ 碘伏由内向外消毒；④ 贴上创可贴或包扎，保持干燥，注意红肿热痛等感染迹象。"),
    ], cf=0.88, priority=8)

    r("EM-05", "大量出血割伤", [
        typ("割伤"), bleed("大量"),
    ], [
        level("紧急（立即压迫止血并拨打 120）"),
        advice("EM-05", "① 立即拨打 120；② 用干净布/纱布直接、持续压迫伤口，不要反复揭开查看；③ 抬高伤肢高于心脏；④ 浸透的布不要取下，继续加层压迫；⑤ 仅在失控大出血且经培训时使用止血带并记录时间。"),
    ], cf=0.95, priority=17)

    # ========== 骨折 ==========
    r("EM-06", "闭合性骨折", [
        typ("骨折"), conscious("清醒"),
    ], [
        level("中度（固定后就医）"),
        advice("EM-06", "① 让伤者保持原位不动；② 用夹板或硬物固定伤处上下两个关节，垫软布；③ 冰敷消肿，抬高患肢；④ 不要尝试复位或揉按；⑤ 尽快送医拍片。"),
    ], cf=0.89, priority=10)

    r("EM-07", "开放性骨折伴大出血", [
        typ("骨折"), bleed("大量"),
    ], [
        level("危急（立即拨打 120）"),
        advice("EM-07", "① 立即拨打 120；② 先直接压迫止血，用干净布覆盖外露骨端，不要回纳；③ 在牵引下小心固定伤肢；④ 保暖并持续观察意识呼吸，等待专业救援。"),
    ], cf=0.95, priority=17)

    # ========== 噎食 ==========
    r("EM-08", "噎食但可咳嗽", [
        typ("噎食窒息"), breathing("正常"),
    ], [
        level("中度（鼓励咳嗽并密切观察）"),
        advice("EM-08", "① 鼓励伤者用力咳嗽，不要盲目拍背或抠取；② 若可咳出异物则观察呼吸；③ 若咳嗽无力、不能说话或出现发绀，立即升级为海姆立克并拨打 120。"),
    ], cf=0.86, priority=9)

    r("EM-09", "噎食伴呼吸困难", [
        typ("噎食窒息"), breathing("困难", "停止"),
    ], [
        level("危急（立即海姆立克并拨打 120）"),
        advice("EM-09", "① 立即拨打 120；② 对清醒成人施海姆立克腹部冲击（孕妇/肥胖者用胸部冲击），直至异物排出；③ 若失去意识，立即开始 CPR 并清除口腔可见异物；④ 不要做盲目手指抠挖。"),
    ], cf=0.96, priority=18)

    # ========== 中暑 ==========
    r("EM-10", "轻症中暑", [
        typ("中暑"), env("户外", "公共场所"),
    ], [
        level("中度（转移降温并观察）"),
        advice("EM-10", "① 迅速转移到阴凉通风处，解开衣物；② 用冷水擦拭、扇风降温；③ 清醒者少量多次补充淡盐水；④ 若出现高热、意识改变，按热射病处理并拨打 120。"),
    ], cf=0.87, priority=10)

    r("EM-11", "热射病（重症中暑）", [
        typ("中暑"), conscious("模糊", "昏迷"),
    ], [
        level("危急（立即拨打 120 快速降温）"),
        advice("EM-11", "① 立即拨打 120；② 转移到阴凉处，脱去多余衣物，用冷水浸泡或冰敷大血管处快速降温；③ 持续扇风，监测体温；④ 意识不清者不要喂水，防误吸。"),
    ], cf=0.96, priority=18)

    # ========== 触电 ==========
    r("EM-12", "触电（已脱离电源）", [
        typ("触电"), env("家中", "工厂工地"),
    ], [
        level("紧急（立即拨打 120 并监测）"),
        advice("EM-12", "① 确认已断电，用干燥木棍等绝缘物使伤者脱离电源，切勿徒手拉拽；② 呼叫 120；③ 检查意识与呼吸，必要时 CPR；④ 即使表面正常也须就医，排查迟发性心律失常；⑤ 烧灼处用干净布覆盖。"),
    ], cf=0.93, priority=16)

    r("EM-13", "触电致呼吸停止", [
        typ("触电"), breathing("停止"),
    ], [
        level("危急（立即 CPR + AED + 120）"),
        advice("EM-13", "① 立即拨打 120 并让人取 AED；② 开始 CPR（按压 100–120 次/分，深度 5–6 cm，30:2）；③ AED 到达后立即开机按语音提示除颤；④ 持续复苏直到急救人员接手，不要轻易停止。"),
    ], cf=0.97, priority=19)

    # ========== 溺水 ==========
    r("EM-14", "溺水救上岸", [
        typ("溺水"), env("水中"),
    ], [
        level("危急（立即拨打 120）"),
        advice("EM-14", "① 确保自身安全，将伤者救离水体并拨打 120；② 清理口鼻异物，开放气道；③ 无呼吸者先给 5 次人工呼吸，再按 30:2 做 CPR；④ 不要倒挂控水；⑤ 保暖并持续观察，即使醒着也须就医。"),
    ], cf=0.95, priority=17)

    r("EM-15", "溺水后意识清醒", [
        typ("溺水"), conscious("清醒"),
    ], [
        level("中度（保暖观察并就医）"),
        advice("EM-15", "① 擦拭保暖，让伤者安静休息；② 观察是否咳嗽、胸闷、嗜睡等溺水后反应；③ 尽快送医检查，警惕迟发性肺水肿；④ 不要让其独自活动。"),
    ], cf=0.85, priority=9)

    # ========== 鼻出血 ==========
    r("EM-16", "少量鼻出血", [
        typ("鼻出血"), bleed("少量"),
    ], [
        level("轻度（自行止血）"),
        advice("EM-16", "① 坐直并稍前倾，不要仰头；② 用拇指食指捏住鼻翼软骨部分 10–15 分钟，期间不要松手查看；③ 额头冷敷；④ 止血后不要挖鼻，若反复出血就医。"),
    ], cf=0.88, priority=8)

    r("EM-17", "大量鼻出血或意识异常", [
        typ("鼻出血"), conscious("模糊", "昏迷"),
    ], [
        level("紧急（立即拨打 120）"),
        advice("EM-17", "① 立即拨打 120；② 让伤者坐位前倾或侧卧，防止血液误吸；③ 持续捏鼻翼压迫，清理口鼻；④ 记录出血量与时间，等待急救。"),
    ], cf=0.92, priority=15)

    # ========== 扭伤 ==========
    r("EM-18", "普通扭伤", [
        typ("扭伤"), conscious("清醒"),
    ], [
        level("轻度（RICE 原则处理）"),
        advice("EM-18", "① Rest 停止活动、避免负重；② Ice 用毛巾包冰袋冷敷 15–20 分钟，每 2–3 小时一次；③ Compression 弹性绷带适度加压；④ Elevation 抬高患肢；⑤ 48 小时内不要热敷、揉搓或饮酒。"),
    ], cf=0.87, priority=8)

    r("EM-19", "户外扭伤无法立即就医", [
        typ("扭伤"), env("户外"),
    ], [
        level("中度（固定后尽快就医）"),
        advice("EM-19", "① 停止活动，用临时夹板或绷带固定；② 冰敷或冷泉水冷敷；③ 抬高患肢并减少移动；④ 尽快撤离并就医排除骨折，途中避免负重。"),
    ], cf=0.83, priority=9)

    # ========== 低血糖 ==========
    r("EM-20", "清醒者低血糖", [
        typ("低血糖"), conscious("清醒"),
    ], [
        level("中度（立即补糖并观察）"),
        advice("EM-20", "① 立即摄入约 15–20 g 快速糖（糖水、糖果、含糖饮料）；② 15 分钟后复测或评估，未缓解再补一次；③ 缓解后吃少量复合碳水；④ 记录发生原因，就医排查病因。"),
    ], cf=0.89, priority=11)

    r("EM-21", "意识改变的低血糖", [
        typ("低血糖"), conscious("模糊", "昏迷"),
    ], [
        level("危急（立即拨打 120，切勿喂食）"),
        advice("EM-21", "① 立即拨打 120；② 让伤者侧卧，保持气道通畅，绝对不要强行喂水喂食，防误吸窒息；③ 保暖并监测呼吸；④ 若有胰高血糖素且经培训可依说明使用；⑤ 等待急救，不要自行 驾车 送医。"),
    ], cf=0.95, priority=17)

    # ========== 过敏休克 ==========
    r("EM-22", "过敏伴呼吸困难", [
        typ("过敏休克"), breathing("困难", "停止"),
    ], [
        level("危急（立即拨打 120）"),
        advice("EM-22", "① 立即拨打 120，说明疑似过敏性休克；② 让伤者平卧、抬高下肢（呼吸困难可半坐位），保暖；③ 若有肾上腺素自动注射器，按说明大腿外侧肌注；④ 监测呼吸心跳，必要时 CPR；⑤ 即使缓解也必须就医观察。"),
    ], cf=0.96, priority=18)

    r("EM-23", "过敏休克早期", [
        typ("过敏休克"), conscious("清醒"),
    ], [
        level("紧急（平卧观察并尽快就医）"),
        advice("EM-23", "① 立即停止接触可疑过敏原；② 平卧、抬高下肢、保暖；③ 观察皮疹、喉头紧缩、血压变化；④ 尽快就医；⑤ 出现呼吸困难或意识改变立即拨打 120。"),
    ], cf=0.90, priority=13)

    # ========== 心脏骤停 ==========
    r("EM-24", "心脏骤停无呼吸", [
        typ("心脏骤停"), breathing("停止"),
    ], [
        level("危急（立即 CPR + 120）"),
        advice("EM-24", "① 立即呼叫 120 并让人取 AED；② 判断无呼吸无脉搏后立即 CPR：胸骨下半部按压，频率 100–120 次/分，深度 5–6 cm，按压与通气 30:2；③ 尽量不间断按压；④ AED 到达立即使用；⑤ 持续到专业人员接手。"),
    ], cf=0.98, priority=20)

    r("EM-25", "心脏骤停现场有 AED", [
        typ("心脏骤停"), gear("AED"),
    ], [
        level("危急（立即使用 AED 并 CPR）"),
        advice("EM-25", "① 开机后严格按 AED 语音提示操作，贴片位置按图示；② 分析心律时所有人离开患者；③ 电击后立即继续 CPR 2 分钟；④ 反复循环直至患者恢复或急救人员到达；⑤ 全程保持呼叫 120。"),
    ], cf=0.97, priority=19)

    # ========== 昏迷 ==========
    r("EM-26", "昏迷有呼吸", [
        typ("昏迷"), conscious("昏迷"), breathing("正常", "困难"),
    ], [
        level("危急（立即拨打 120）"),
        advice("EM-26", "① 立即拨打 120；② 开放气道并置于稳定侧卧位，防止呕吐误吸；③ 检查呼吸与脉搏，必要时 CPR；④ 不要强行喂水、不要随意搬动（疑脊柱损伤时）；⑤ 保暖并守护至急救到达。"),
    ], cf=0.95, priority=17)

    r("EM-27", "昏迷伴呼吸停止", [
        typ("昏迷"), breathing("停止"),
    ], [
        level("危急（立即 CPR + 120）"),
        advice("EM-27", "① 立即呼叫 120；② 仰卧于坚硬平面，开放气道，立即 CPR 30:2；③ 取来 AED 并按提示使用；④ 不要因判断而延误按压；⑤ 持续复苏，直到专业救援接手。"),
    ], cf=0.97, priority=20)

    # ========== 彩蛋（隐藏规则）==========
    r("EM-EGG-01", "【隐藏】SOLCAT 急救侠 · 黄金四分钟", [
        C("彩蛋关键词", O.EQ, EGG_SECRET),
    ], [
        level("SOLCAT 急救侠 · 黄金四分钟"),
        advice("EM-EGG-01", "隐藏身份解锁：心脏骤停后的 4 分钟是黄金救援时间。秘籍：识别骤停（无反应+无呼吸）→ 呼救取 AED → 高质量 CPR → 尽早除颤。平时参加正规急救培训，才能真正帮到他人。⚠️ 本条仍为科普，不能替代专业医疗救助。"),
    ], cf=0.98, priority=99, desc="输入暗号 solcat急救侠 解锁")

    r("EM-EGG-02", "【隐藏】开发者模式", [
        C(EGG_DEV, O.TRUE, True),
    ], [
        level("SOLCAT 院前急救实验室首席"),
        advice("EM-EGG-02", "Konami 秘籍生效：全部规则已展开。记住——先保证现场安全，再施救，及时呼救，等待并配合专业人员。推理，是一件很酷的事。"),
    ], cf=0.98, priority=98, desc="Konami ↑↑↓↓←→←→BA 解锁")

    return kb


def plan(profile: dict, verbose: bool = True) -> dict:
    """给定现场事实字典，运行急救分级推理。"""
    kb = build_emergency_kb()
    eng = InferenceEngine(kb)
    facts = [Fact(k, v) for k, v in profile.items()]
    wm = eng.forward(facts)

    levels = [
        {"name": f.value, "cf": round(f.cf, 3), "source": f.source}
        for k, f in wm.items() if k.startswith("分级:") and f.cf > 0
    ]
    levels.sort(key=lambda x: -x["cf"])
    advices = [
        {"text": f.value, "cf": round(f.cf, 3)}
        for k, f in wm.items() if k.startswith("建议·") and f.cf > 0
    ]
    advices.sort(key=lambda x: -x["cf"])

    if verbose:
        print("=" * 62)
        print("🚑  急救处置指导专家系统  v2.1")
        print("=" * 62)
        print(DISCLAIMER)
        print("=" * 62)
        print("现场事实:", profile)
        print("\n【紧急程度分级】")
        for d in levels:
            print(f"  • {d['name']}  置信度 {d['cf']:.1%}  ({d['source']})")
        print("\n【处置步骤（按顺序）】")
        for a in advices:
            print(f"  → {a['text']}  ({a['cf']:.0%})")
        print("\n【推理轨迹】")
        for line in eng.get_explanation().timeline():
            print("  " + line)
        print("\n" + DISCLAIMER)

    return {
        "levels": levels,
        "advice": advices,
        "trace": eng.get_explanation().to_dict(),
        "kb_size": len(kb),
    }


def export_kb(path=None):
    kb = build_emergency_kb()
    path = path or os.path.join(os.path.dirname(os.path.abspath(__file__)), "kb.json")
    kb.save(path)
    return path


if __name__ == "__main__":
    export_kb()
    print("已导出 kb.json，规则数:", len(build_emergency_kb()))
    plan({
        "紧急情况类型": "噎食窒息",
        "意识状态": "清醒",
        "呼吸状态": "困难",
        "出血情况": "无",
        "环境": "公共场所",
        "可用物资": [],
    })
