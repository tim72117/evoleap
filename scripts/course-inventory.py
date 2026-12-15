#!/usr/bin/env python3
"""課程清單:每一課在本機實體檔、本機資料庫、正式機草稿、正式機已發佈的分布。

唯讀,本機與正式機都走 evoleap CLI 的 course list/show、script drafts、backup export(匯出到暫存目錄,結束即刪),
不直接讀資料庫。本機打 --local 的後端(預設環境變數 EVOLEAP_LOCAL_API,沒設是 http://localhost:8190,要在跑);
正式機要先登入(evoleap login,token 效期 7 天),本機後端沒開 -open-studio 時也要(evoleap -api http://localhost:8190 login)。

用法:python3 scripts/course-inventory.py [-o 輸出.md] [--cli evoleap執行檔] [--local 本機後端網址]
CLI 預設用環境變數 EVOLEAP_CLI,沒設就用 PATH 上的 evoleap。
"""
import argparse
import datetime
import difflib
import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile
from collections import Counter

ROOT = pathlib.Path(__file__).resolve().parent.parent
LIVE = "web/src/content/live/"
RECORDINGS = "web/recordings/"
BACKUP = RECORDINGS + "prod-backup-20261129/lesson/"
# 已融入而從全課程清單移除的堂(清單裡已經沒有,統計靠這份紀錄)
REMOVED = "scripts/full-course-removed.json"
FIXTURE = "server/internal/store/storetest/fixture/live/"
# 沒設 EVOLEAP_CLI 就用 PATH 上的 evoleap;找不到時正式機的欄位記為「未取得」,其他照樣產生
DEFAULT_CLI = os.environ.get("EVOLEAP_CLI") or "evoleap"
ZH = {"open": "公開", "draft": "草稿", "planned": "規劃中"}
NA = "未取得"
KIND = "course-inventory"
FC_COURSE = "full-course"


def cli(exe, *args, api=None):
    command = [exe, *(["-api", api] if api else []), *args]
    r = subprocess.run(command, capture_output=True, text=True, timeout=180)
    if r.returncode != 0:
        raise RuntimeError(f"evoleap {args[0]} {args[1]} 失敗(exit {r.returncode})")
    return json.loads(r.stdout)


def read_local(exe, api):
    """本機後端的內容;任何一部分讀不到就結束(不能拿不完整的本機資料比對)。"""
    data = read_server(exe, api)
    if data["errors"]:
        raise SystemExit(f"讀本機後端 {api} 失敗:" + ";".join(data["errors"]))
    courses = [{"id": c["id"], "title": c["title"]} for c in data["courses"]]
    return courses, data["units"], data["lessons"], data["files"], data["studio"]


def read_server(exe, api=None):
    """讀一個 evoleap 伺服器(api 不給就是正式機)。回傳 dict;哪一部分抓不到就是 None,原因放在 errors。"""
    out = {"courses": None, "units": {}, "lessons": None, "drafts": None, "files": None,
           "studio": None, "owners": {}, "errors": []}
    try:
        courses = cli(exe, "course", "list", api=api)["courses"]
        units, lessons = {}, []
        for c in courses:
            d = cli(exe, "course", "show", "-course", c["id"], api=api)
            for n, u in enumerate(d.get("units") or []):
                units[(c["id"], u["id"])] = {"title": u["title"], "hidden": bool(u.get("hidden")), "pos": n}
                for m, l in enumerate(u.get("lessons") or []):
                    lessons.append({"course": c["id"], "id": l["id"], "unit": u["id"], "title": l["title"],
                                    "pos": m, "status": l["status"], "script": l.get("script") or "",
                                    "key": l.get("key") or ""})
        out.update(courses=courses, units=units, lessons=lessons)
    except Exception as e:
        out["errors"].append(f"課程結構:{e}")
    try:
        out["drafts"] = cli(exe, "script", "drafts", api=api).get("drafts") or []
    except Exception as e:
        out["errors"].append(f"腳本草稿:{e}")
    try:
        with tempfile.TemporaryDirectory() as tmp:
            cli(exe, "backup", "export", "-out", tmp, api=api)
            index = json.loads((pathlib.Path(tmp) / "index.json").read_text())["files"]
            for key, source in (("files", "lesson"), ("studio", "studio")):
                out[key] = {f["path"]: (pathlib.Path(tmp) / source / f["path"]).read_text()
                            for f in index if f["source"] == source}
            out["owners"] = {f["path"]: f"{f['courseId']} {f['lessonId']}" for f in index if f.get("lessonId")}
    except Exception as e:
        out["errors"].append(f"腳本內容:{e}")
    return out


def moved_path(path):
    """舊的 lab/ 腳本路徑搬到哪裡(去掉 lab/;研發版兒童課、安裝試做、示範另有新資料夾)。"""
    rest = path[len("lab/"):]
    if rest.startswith("kids/"):
        return "kids-trial/" + rest[len("kids/"):]
    if rest.startswith("vibe-coding/4."):
        return "vibe-coding/trial/" + rest[len("vibe-coding/"):]
    return rest if "/" in rest else "demo/" + rest


# 本機已移除、正式站部署後才刪的舊稿(非 lab/ 路徑)
RETIRED = ("launch/2.2.json", "launch/2.5.json", "launch/2.8.json", "launch/2.9.json")


def drop_pending(prod, local):
    """正式站殘留、部署後才清的舊檔:lab/ 路徑(新路徑已在正式站)與 RETIRED 的舊稿(本機已沒有),
    且沒有課在用的,從比對資料拿掉,回傳(lab 支數, 舊稿路徑)。
    新路徑找不到或還有課指著舊路徑的保留,照一般規則列異常。"""
    paths = [d["path"] for d in prod["drafts"] or []] + list(prod["files"] or {}) + list(prod["studio"] or {})
    have = set(paths)
    used = {l["script"] for l in prod["lessons"] or []}
    old = {p for p in have if p.startswith("lab/") and moved_path(p) in have and p not in used}
    retired = {p for p in have if p.replace(".voice.json", ".json").replace(".mix.json", ".json") in RETIRED
               and p not in used and p not in local}
    lab = len(old)
    old |= retired
    if prod["drafts"] is not None:
        prod["drafts"] = [d for d in prod["drafts"] if d["path"] not in old]
    for key in ("files", "studio"):
        if prod[key] is not None:
            prod[key] = {p: c for p, c in prod[key].items() if p not in old}
    return lab, sorted(retired)


def draft_base(draft):
    """配音、混音草稿歸到同一支腳本。"""
    return draft["path"].replace(".voice.json", ".json").replace(".mix.json", ".json")


def match(prod, local):
    """對應兩邊的課:lesson_key → 腳本路徑 → 同課程同課名 → 同課程同課號。"""
    pairs, left_p, left_l = [], list(prod), list(local)
    rules = [
        ("key", lambda x: x["key"]),
        ("腳本路徑", lambda x: x["script"]),
        ("課名", lambda x: (x["course"], x["title"])),
        ("課號", lambda x: (x["course"], x["id"])),
    ]
    for name, fn in rules:
        index = {fn(x): x for x in left_l if fn(x)}
        for p in list(left_p):
            l = index.get(fn(p)) if fn(p) else None
            if l is not None and l in left_l:
                pairs.append((p, l, name))
                left_p.remove(p)
                left_l.remove(l)
    return pairs + [(p, None, "") for p in left_p] + [(None, l, "") for l in left_l]


def disk_files():
    found = []
    for base in (LIVE, RECORDINGS, FIXTURE):
        found += (ROOT / base).rglob("*.json")
    for d in (ROOT / "server").glob("removed-lessons-*"):
        found += d.rglob("*.json")
    skip = {"index.json", "catalog.json", "summaries-before.json", "changes.json"}
    return sorted(p.relative_to(ROOT).as_posix() for p in found
                  if p.name not in skip and not p.is_relative_to(ROOT / LIVE / "data"))


def same_json(path, content):
    try:
        return json.loads((ROOT / path).read_text()) == json.loads(content)
    except (ValueError, OSError):
        return False


def short(path):
    for prefix, alias in ((BACKUP, "B/"), (LIVE, "L/"), (RECORDINGS, "R/")):
        if path.startswith(prefix):
            return alias + path[len(prefix):]
    return path


def physical(scripts, disk, contents):
    """回傳(類別, 顯示文字, 對到的所有檔)。"""
    hits = {"原始檔": [], "研發版": [], "舊副本": [], "假資料": []}
    for s in scripts:
        for f in disk:
            if f == LIVE + s:
                hits["原始檔"].append(f)
            elif f == LIVE + "lab/" + s:
                hits["研發版"].append(f)
            elif f.startswith(RECORDINGS) and f.endswith("/" + s):
                hits["舊副本"].append(f)
            elif f == FIXTURE + s:
                hits["假資料"].append(f)
    every = [f for v in hits.values() for f in v]
    for kind in ("原始檔", "研發版", "舊副本"):
        if not hits[kind]:
            continue
        current = next((contents[s] for s in scripts if s in contents), None)
        best = sorted(hits[kind], key=lambda f: (
            not (current is not None and same_json(f, current)), not f.startswith(BACKUP), f))[0]
        diff = "" if current is None else ("(同)" if same_json(best, current) else "(異)")
        return kind, f"{kind} {short(best)}{diff}", every
    if hits["假資料"]:
        return "假資料", "僅測試假資料", every
    return "無", "—", every


def title_of(path, sources):
    for source in sources:
        if source and path in source:
            try:
                return json.loads(source[path]).get("title") or ""
            except ValueError:
                return ""
    try:
        return json.loads((ROOT / LIVE / path).read_text()).get("title") or ""
    except (ValueError, OSError):
        return ""


class Where:
    """一個腳本路徑在各處的狀態。"""

    def __init__(self, prod, llessons, lfiles, lstudio):
        self.prod, self.llessons, self.lfiles, self.lstudio = prod, llessons, lfiles, lstudio
        self.known = prod["files"] is not None and prod["lessons"] is not None

    def lessons(self, paths):
        """用這些腳本的課:[(標示, 正式站狀態或 None)]。"""
        found = {f"{l['course']} {l['id']}": l["status"]
                 for l in self.prod["lessons"] or [] if l["script"] in paths}
        for l in self.llessons:
            if l["script"] in paths:
                found.setdefault(f"{l['course']} {l['id']}", None)
        return list(found.items())

    def local_db(self, paths):
        if any(p in self.lfiles for p in paths):
            return "課程"
        return "基地" if any(p in self.lstudio for p in paths) else ""

    def prod_state(self, paths):
        """回傳(草稿欄, 是否已發佈)。"""
        if not self.known:
            return NA, False
        lessons = self.lessons(paths)
        parts = []
        if any(p in self.prod["studio"] for p in paths):
            parts.append("基地檔")
        if any(status in ("draft", "planned") for _, status in lessons):
            parts.append("課程草稿")
        if any(d["path"] in paths for d in self.prod["drafts"] or []):
            parts.append("腳本草稿")
        return "+".join(parts), any(status == "open" for _, status in lessons)


def outline():
    """全課程大綱的堂 = 清單現有的堂 + 移除紀錄裡的堂,依課號排序;回傳 (堂的清單, 紀錄裡的腳本覆寫)。"""
    data = json.loads((ROOT / LIVE / "data/full-course.json").read_text())
    entries = [{"code": l["code"], "title": l["title"], "unit_title": u["title"], "stage": stage["title"]}
               for stage in data["stages"] for u in stage["units"] for l in u["lessons"]]
    path = ROOT / REMOVED
    removed = json.loads(path.read_text())["removed"] if path.is_file() else []
    listed = {e["code"] for e in entries}
    override = {}
    for r in removed:
        if r["code"] in listed:
            raise RuntimeError(f"{r['code']} 同時在全課程清單和 {REMOVED}")
        entries.append({"code": r["code"], "title": r["title"], "unit_title": r["unit"], "stage": r["stage"],
                        "removed": {"state": r["state"], "linked": r["linked"]}})
        override.update({f"{r['code']}-{kind}": p for kind, p in r["scripts"].items()})
    return sorted(entries, key=lambda e: [int(n) for n in e["code"].split(".")]), override


def full_course(where, anomalies):
    """全課程大綱(data/full-course.json 加移除紀錄)逐堂的 AI 版與知識版。"""
    entries, removed_override = outline()
    source = (ROOT / "web/src/studio/proposal/fullCourse.ts").read_text()
    override = dict(re.findall(r"'(\d+\.\d+-(?:ai|know))':\s*'([^']+)'", source))
    override.update(removed_override)
    dbs = [where.lfiles, where.lstudio, where.prod["files"], where.prod["studio"]]
    items, used, heads = [], set(), {}
    for lesson in entries:
        code = lesson["code"]
        number = int(code.split(".")[0])
        first = number not in heads
        unit_name = heads.setdefault(number, f"{number} {lesson['unit_title']}({lesson['stage']})")
        item = {"code": code, "title": lesson["title"], "slots": {}, "paths": set(),
                "override": any(f"{code}-{k}" in override for k in ("ai", "know")),
                "number": number, "unit_name": unit_name, "removed": lesson.get("removed"),
                "unit": unit_name if first else ""}
        for kind in ("ai", "know"):
            main = override.get(f"{code}-{kind}", f"full-course/{code}-{kind}.json")
            paths = [main]
            formal = f"vibe-coding/fc-{code}-{kind}.json"
            # 舊版 fc-<課號> 只在標題仍是這一堂時算數(大綱刪課遞補後,同課號可能是別堂的舊腳本)
            if formal != main and any(db and formal in db for db in dbs) \
                    and norm(title_of(formal, dbs) or "") == norm(lesson["title"]):
                paths.append(formal)
            used.update(paths)
            item["paths"].update(paths)
            disk = next((p for p in paths if (ROOT / LIVE / p).is_file()), "")
            db = where.local_db(paths)
            draft, published = where.prod_state(paths)
            linked = [label for label, _ in where.lessons(paths)]
            in_db = next((p for p in paths if any(d and p in d for d in dbs)), "")
            exists = bool(disk or in_db)
            default = f"full-course/{code}-{kind}.json"
            if disk == default:
                text = ""
            elif (disk or in_db) == default:
                text = "無檔"  # 樣板把「沒寫」顯示成有實體檔,沒檔一定要寫出來
            elif exists:
                text = f"無檔,用 {(in_db or disk).rsplit('/', 1)[1]}"
            else:
                text = "沒有腳本"
            if f"{code}-{kind}" in override:
                other = title_of(override[f"{code}-{kind}"], dbs)
                if other and other.split(":")[0].split("：")[0] not in lesson["title"] \
                        and lesson["title"].split("(")[0].split("（")[0] not in other:
                    anomalies.append(f"全課程 {code}:大綱「{lesson['title']}」,對應的正式腳本標題是「{other}」")
            item["slots"][kind] = {"text": text, "disk": bool(disk), "exists": exists, "db": bool(db),
                                   "draft": bool(draft) and draft != NA, "pub": published,
                                   "draft_text": draft, "lessons": linked}
        items.append(item)
    return items, used


def norm(title):
    return re.sub(r"[\s::,,、。..()()「」…\-—]", "", title).lower()


def classify(items, rows):
    """每堂全課程大綱判定是否融入正式課程(融入 = 已融入/不確定/未融入),結果寫回 items。

    依序:腳本路徑(正式課的腳本就是這堂的腳本)→ 課名完全相同(忽略空白與標點)→ 課名相近
    (相似度 0.6 以上或互相包含,列不確定)→ 未融入。大綱沒有 lesson_key;fullCourse.ts 的覆寫標記
    只在目前有正式課用那個腳本時算數。不判斷「意思相近但課名不像」。
    """
    formal = []
    for r in rows:
        # 全課程大綱自己開成的課不算「融入」,否則每一堂都會對到自己
        if r["course"] == FC_COURSE:
            continue
        lessons = [x for x in (r["prod"], r["local"]) if x]
        formal.append((f"{r['course']} {r['id']}", list(dict.fromkeys(x["title"] for x in lessons)),
                       {x["script"] for x in lessons if x["script"]}))
    for item in items:
        t = norm(item["title"])
        by_path = [(label, titles) for label, titles, scripts in formal if scripts & item["paths"]]
        exact = [label for label, titles, _ in formal
                 if label not in dict(by_path) and t in map(norm, titles)]
        near = [label for label, titles, _ in formal
                if any(difflib.SequenceMatcher(None, t, norm(x)).ratio() >= 0.6
                       or (min(len(t), len(norm(x))) >= 4 and (t in norm(x) or norm(x) in t)) for x in titles)]
        head = re.split(r"[::((]", item["title"])[0]
        same_topic = any(head in x or re.split(r"[::((]", x)[0] in item["title"]
                         for _, titles in by_path for x in titles)
        item["note"] = ""
        if item["removed"]:
            item.update(item["removed"])
        elif by_path and (same_topic or exact):
            item["state"] = "已融入(腳本)"
            item["linked"] = [l for l, _ in by_path] + [f"{l}(課名)" for l in exact]
        elif by_path:
            item["state"] = "不確定"
            item["linked"] = [f"{l}「{titles[0]}」(腳本相同、課名不同)" for l, titles in by_path]
        elif exact:
            item["state"] = "已融入(課名)"
            item["linked"] = exact
        elif near:
            item["state"] = "不確定"
            item["linked"] = [f"{label}「{titles[0]}」(課名相近)" for label, titles, _ in formal if label in near]
        else:
            item["state"] = "未融入"
            item["linked"] = []
            if item["override"]:
                item["note"] = "曾轉入正式課,目前沒有課在用"


def tally(items):
    states = Counter(i["state"].split("(")[0] for i in items)
    return states["已融入"], states["不確定"], states["未融入"]


def lab_scripts(where, disk, used):
    """大綱以外的研發課程腳本:只在研發基地(studio_files)、不屬於任何一課的舊課程腳本。"""
    demo = re.compile(r"^(promo/|demo/|(actors|read-along|book|fable|scenes)/)")
    course = re.compile(r"^(launch|software|vibe-coding|kids|kids-trial|full-course|l0|web|life-tools|mangrove|elephant|ai-tips)/")
    studio = set(where.lstudio) | set(where.prod["studio"] or {})
    local = {f[len(LIVE):] for f in disk if f.startswith(LIVE) and f.endswith(".json") and f[len(LIVE):] in studio}
    every = {p for p in local | studio
             if (course.match(p) or demo.match(p) and not p.startswith("promo/")) and not p.endswith((".voice.json", ".mix.json"))
             and not p.startswith("full-course/") and p not in used}
    rows = []
    for path in sorted(p for p in every if not demo.match(p)):
        draft, published = where.prod_state([path])
        linked = [label for label, _ in where.lessons([path])]
        if not linked and path.startswith("kids-trial/"):
            linked = [f"{label}(研發版)" for label, _ in where.lessons(["kids/" + path[len("kids-trial/"):]])]
        rows.append({"path": path, "title": title_of(path, [where.prod["studio"], where.lstudio]),
                     "disk": path in local, "db": where.local_db([path]), "draft": draft,
                     "pub": published, "lessons": linked})
    return rows, sum(bool(demo.match(p)) for p in every), {LIVE + p for p in local}


def build(exe, local_api):
    lcourses, lunits, llessons, lfiles, lstudio = read_local(exe, local_api)
    prod = read_server(exe)
    prod["pending"] = drop_pending(prod, set(lfiles) | set(lstudio))
    plessons, pfiles, drafts = prod["lessons"], prod["files"], prod["drafts"]
    disk = disk_files()
    contents = {**lfiles, **(pfiles or {})}
    mapped, anomalies, rows, grouped = set(), [], [], {}

    for p, l, how in match(plessons or [], llessons):
        x = p or l
        scripts = list(dict.fromkeys(z["script"] for z in (p, l) if z and z["script"]))
        kind, ftext, every = physical(scripts, disk, contents)
        mapped.update(every)
        label = f"{x['course']} {x['id']}"
        if p and l:
            if (p["course"], p["id"]) != (l["course"], l["id"]):
                anomalies.append(f"改號:本機 {l['course']} {l['id']} = 正式 {label}(依{how}對應)")
            if how in ("課名", "課號"):
                anomalies.append(f"{label}:key 與腳本路徑都對不上,僅依{how}對應")
            if p["status"] != l["status"]:
                state = f"本機「{ZH[l['status']]}」、正式「{ZH[p['status']]}」"
                grouped.setdefault(f"狀態不同:{state}", []).append(label)
            if p["title"] != l["title"]:
                anomalies.append(f"{label}:課名不同,本機「{l['title']}」,正式「{p['title']}」")
            if p["script"] != l["script"]:
                if l["script"] and not p["script"]:
                    grouped.setdefault("本機有指定腳本、正式尚無發佈版腳本", []).append(label)
                elif p["script"] and not l["script"]:
                    grouped.setdefault("正式有指定腳本、本機沒有", []).append(label)
                else:
                    anomalies.append(f"{label}:腳本路徑不同,本機 {l['script']},正式 {p['script']}")
        elif p:
            anomalies.append(f"正式有、本機資料庫沒有:{label}「{p['title']}」({ZH.get(p['status'])})")
        elif plessons is not None:
            anomalies.append(f"本機資料庫有、正式沒有:{label}「{l['title']}」({ZH.get(l['status'])})")

        ldb = "—"
        if l:
            ldb = l["status"] + (f"(本機課號 {l['id']})" if p and l["id"] != x["id"] else "")
        if plessons is None:
            pdraft = ppub = NA
        elif not p:
            pdraft = ppub = "無此課"
        else:
            parts = [ZH[p["status"]]] if p["status"] != "open" else []
            if drafts is None:
                parts.append("腳本草稿未取得")
            else:
                # 掛在這堂的草稿,或路徑是這堂腳本的未掛課草稿(正式課沒指定腳本時看本機的)
                script = p["script"] or (l["script"] if l else "")
                ds = [d for d in drafts
                      if (d.get("courseId"), d.get("lessonId")) == (p["course"], p["id"])
                      or (not d.get("lessonId") and script and draft_base(d) == script)]
                if ds:
                    marks = [m for m, on in (("未掛課", any(not d.get("lessonId") for d in ds)),
                                             ("過期", any(d.get("stale") for d in ds))) if on]
                    parts.append(f"腳本草稿{len(ds)}" + (f"({'、'.join(marks)})" if marks else ""))
            pdraft = "、".join(parts) or "—"
            unit = prod["units"].get((p["course"], p["unit"]), {})
            ppub = ("公開" + ("(單元隱藏)" if unit.get("hidden") else "")) if p["status"] == "open" else "—"

        for side, z, files in (("正式", p, pfiles), ("本機", l, lfiles)):
            if not z or files is None:
                continue
            if z["script"] and z["script"] not in files:
                anomalies.append(f"{side} {label}:指定腳本 {z['script']} 但資料庫沒有這個檔")
            if z["status"] == "open" and not z["script"]:
                anomalies.append(f"{side} {label}:公開但沒有腳本")
        rows.append({"course": x["course"], "unit": x["unit"], "id": x["id"], "pos": x["pos"],
                     "title": x["title"], "file": ftext, "kind": kind, "local": l, "prod": p,
                     "ldb": ldb, "pdraft": pdraft, "ppub": ppub})

    if pfiles is not None:
        diff = sorted(k for k in pfiles.keys() & lfiles.keys()
                      if json.loads(pfiles[k]) != json.loads(lfiles[k]))
        for name, paths in (("本機與正式內容不同", diff),
                            ("只在正式資料庫", sorted(pfiles.keys() - lfiles.keys())),
                            ("只在本機資料庫", sorted(lfiles.keys() - pfiles.keys()))):
            if paths:
                anomalies.append(f"腳本檔{name}({len(paths)}):" + "、".join(paths))
    if drafts:
        used = {r["prod"]["script"] or (r["local"] or {}).get("script", "") for r in rows if r["prod"]}
        loose = [d["path"] for d in drafts if draft_base(d) not in used and not d.get("lessonId")]
        kept = [p for p in loose if p.startswith("full-course/")]
        loose = [p for p in loose if p not in kept]
        if kept:
            anomalies.append(f"全課程存檔草稿(不掛課,屬於下方全課程區){len(kept)} 份")
        if loose:
            anomalies.append(f"正式腳本草稿沒有對應任何課({len(loose)}):" + "、".join(loose))

    anomalies = [f"{name}({len(v)} 課):" + "、".join(v) for name, v in grouped.items()] + anomalies

    where = Where(prod, llessons, lfiles, lstudio)
    items, used = full_course(where, anomalies)
    classify(items, rows)
    labs, demos, lab_files = lab_scripts(where, disk, used)
    mapped.update(LIVE + p for p in used)
    mapped.update(lab_files)

    orphans = {}
    for f in disk:
        if f in mapped or f.replace(".voice.json", ".json").replace(".mix.json", ".json") in mapped:
            continue
        orphans.setdefault(short(f).rsplit("/", 1)[0], []).append(f.rsplit("/", 1)[1])
    return render(lcourses, lunits, prod, rows, anomalies, orphans, items, labs, demos)


def stats(rows, prod):
    kinds = Counter(r["kind"] for r in rows)
    local = Counter(r["local"]["status"] for r in rows if r["local"])
    ps = Counter(r["prod"]["status"] for r in rows if r["prod"])
    ok = prod["lessons"] is not None
    scripts = sum("腳本草稿" in r["pdraft"] and "未取得" not in r["pdraft"] for r in rows)
    return {
        "n": len(rows),
        "file": sum(kinds[k] for k in ("原始檔", "研發版", "舊副本")),
        "kinds": kinds,
        "db": sum(local.values()),
        "db_note": f"open {local['open']}/draft {local['draft']}/planned {local['planned']}",
        "draft": ps["draft"] + ps["planned"] if ok else NA,
        "draft_note": f"draft {ps['draft']}/planned {ps['planned']}" if ok else NA,
        "scripts": scripts if ok and prod["drafts"] is not None else NA,
        "pub": ps["open"] if ok else NA,
    }


def render(lcourses, lunits, prod, rows, anomalies, orphans, items, labs, demos):
    """輸出 omixor 文件(kind: course-inventory,版面見樣板文件「樣板：課程清單」)。

    樣板引擎只認開頭欄位、## / ### 小標與清單(不認表格):「## 課程」下每個 ### 是一門課的標題
    或一堂課;一堂課只寫有值的項目,沒寫的由樣板顯示成「無」或「—」。
    """
    now = datetime.datetime.now().astimezone().strftime("%Y-%m-%d %H:%M %z")
    courses = [{"id": c["id"], "title": c["title"]} for c in (prod["courses"] or [])]
    courses += [c for c in lcourses if c["id"] not in {x["id"] for x in courses}]
    s = stats(rows, prod)
    k = s["kinds"]
    meta = {
        "kind": KIND,
        "generated": now,
        "total_file": s["file"],
        "note_file": f"原始檔 {k['原始檔']}、研發版 {k['研發版']}、舊副本 {k['舊副本']};無檔 {s['n'] - s['file']}",
        "total_db": s["db"],
        "note_db": s["db_note"],
        "total_draft": s["draft"],
        "note_draft": f"{s['draft_note']};另有腳本草稿 {s['scripts']} 課",
        "total_pub": s["pub"],
        "note_pub": f"{len(courses)} 門課、{s['n']} 堂",
    }
    slots = [x for i in items for x in i["slots"].values()]
    ok = prod["files"] is not None and prod["lessons"] is not None
    meta.update({
        "fc_file": sum(x["disk"] for x in slots),
        "fc_file_note": f"大綱 {len(items)} 堂 × 2 版 = {len(slots)};完全沒有腳本 {sum(not x['exists'] for x in slots)}",
        "fc_db": sum(x["db"] for x in slots),
        "fc_draft": sum(x["draft"] for x in slots) if ok else NA,
        "fc_pub": sum(x["pub"] for x in slots) if ok else NA,
    })
    meta["fc_in"], meta["fc_unsure"], meta["fc_out"] = tally(items)
    by_path = sum(i["state"] == "已融入(腳本)" for i in items)
    done_slots = [x for i in items if i["state"].startswith("已融入") for x in i["slots"].values()]
    left = sum(x["disk"] for x in done_slots)
    files_note = f"這 {meta['fc_in']} 堂的全課程實體檔剩 {left} 支、已刪 {len(done_slots) - left} 支(每堂 AI、知識兩支,含改用正式腳本的)"
    meta["fc_in_note"] = (f"這是融入的堂數,刪檔不會減少。{files_note}。"
                          f"腳本路徑相同 {by_path}、只有課名相同 {meta['fc_in'] - by_path}")
    if prod["errors"]:
        meta["warning"] = "正式站有資料未取得(不代表沒有):" + ";".join(prod["errors"]).replace("\n", " ")
    out = ["---", *(f"{key}: {value}" for key, value in meta.items()), "---",
           "# 課程清單:本機與正式站分布", "",
           "由 python3 scripts/course-inventory.py 產生,請勿手改(下次更新會整份覆蓋)。", "",
           "## 圖例", "",
           f"- 本機實體檔:原始檔 = {LIVE} 下同腳本路徑;研發版 = {LIVE}lab/ 下同名檔(舊配置);舊副本 = 錄製或備份留下的副本(不進 git)",
           "- (同)/(異)= 與正式站(沒有則本機資料庫)的腳本內容相同或不同;測試假資料不算實體檔,.claude/worktrees 不掃",
           f"- 路徑縮寫:L/ = {LIVE},B/ = {BACKUP},R/ = {RECORDINGS}",
           "- 本機資料庫:open(公開)、draft、planned",
           "- 正式草稿:草稿 / 規劃中是課的狀態;腳本草稿N = N 個未發布的腳本草稿檔(未掛課 = 草稿沒掛在課上、靠同一腳本路徑歸到這堂;過期 = 存下後正式版又改過)",
           "- 兩邊的課依序用 lesson_key、腳本路徑、課名、課號對應;課號以正式站為準", "",
           "## 課程", ""]
    for c in courses:
        mine = [r for r in rows if r["course"] == c["id"]]
        t = stats(mine, prod)
        out += [f"### {c['title']}({c['id']})",
                f"- 課程:{c['id']}", f"- 課數:{t['n']}", f"- 實體檔:{t['file']}", f"- 資料庫:{t['db']}",
                f"- 正式草稿:{t['draft']}", f"- 已發佈:{t['pub']}"]
        if not mine:
            out += ["- 空:尚無任何課。"]
        if c["id"] == FC_COURSE:
            # 逐堂已在下方全課程區,這裡只列大綱區沒有的課
            shown = {f"{i['code']}-{kind}" for i in items if not i["state"].startswith("已融入")
                     for kind in i["slots"]}
            repeated = [r for r in mine if r["id"] in shown]
            mine = [r for r in mine if r["id"] not in shown]
            if repeated:
                statuses = Counter(r["ldb"] for r in repeated)
                summary = "、".join(f"{k} {n}" for k, n in statuses.most_common())
                out += [f"- 空:{len(repeated)} 堂(大綱 {len(repeated) // 2} 堂 × AI、知識兩版;本機 {summary})"
                        "逐堂見下方「全課程(逐堂)」,這裡不重複。"]
        out.append("")
        units = {**{u: v for (cid, u), v in lunits.items() if cid == c["id"]},
                 **{u: v for (cid, u), v in prod["units"].items() if cid == c["id"]}}
        for u in sorted({r["unit"] for r in mine}, key=lambda u: units.get(u, {}).get("pos", 999)):
            info = units.get(u, {})
            unit = info.get("title", u) + ("(隱藏)" if info.get("hidden") else "")
            members = sorted((r for r in mine if r["unit"] == u), key=lambda r: (r["prod"] is None, r["pos"]))
            for n, r in enumerate(members):
                out.append(f"### {r['id']} {r['title']}")
                if n == 0:
                    out.append(f"- 單元:{unit}")
                out += [f"- {label}:{r[field]}" for label, field in
                        (("檔", "file"), ("本機", "ldb"), ("草稿", "pdraft"), ("發佈", "ppub"))
                        if r[field] != "—"]
    lab, retired = prod["pending"]
    if lab or retired:
        out += ["", "## 待部署後清除", ""]
        if lab:
            out.append(f"- 正式站舊路徑 lab/ 的腳本共 {lab} 個路徑:已搬到新路徑,部署後清除(不是異常,也不列入比對)")
        if retired:
            out.append(f"- 正式站舊稿 {len(retired)} 支(本機已移除),部署後清除:" + "、".join(retired))
    out += ["", "## 異常與差異", ""]
    out += [f"- {a}" for a in anomalies] or ["- 無"]
    out += ["", "## 只有實體檔、沒有對應任何課", ""]
    for folder, names in sorted(orphans.items()):
        more = " …" if len(names) > 3 else ""
        out.append(f"- {folder}({len(names)} 檔):{', '.join(names[:3])}{more}")

    # 全課程:只寫和預設不同的值。預設 = AI 版、知識版都用 full-course/<課號>-<ai|know>.json,其他欄位為無
    names = {"ai": "AI", "know": "知識"}
    out += ["", "## 全課程", "",
            f"- 全環節課程大綱,每堂有 AI 版與知識版;已開成課程 {FC_COURSE} 的堂只在這裡逐堂列,融入判定不把 {FC_COURSE} 這門課算進去",
            "- AI / 知識沒寫 = 有實體檔 full-course/<課號>-ai.json / -know.json;無檔 = 沒有實體檔(腳本看本機與草稿欄);沒寫本機、草稿、發佈、對應 = 沒有",
            "- 已融入(腳本) = 有正式課(任何狀態)的腳本就是這堂的腳本;已融入(課名) = 腳本不同或沒掛,但正式課的課名相同(忽略空白與標點)",
            "- 不確定 = 腳本相同但課名對不起來,或課名只是相近(相似度 0.6 以上、互相包含)",
            "- 未融入 = 以上都沒有。大綱沒有 lesson_key;意思相近但課名不像的沒有判斷",
            "- 這裡只列不確定與未融入;已融入的堂不列,小計與上方數字卡仍是完整數字",
            f"- 已融入而自研發基地清單移除的堂記在 {REMOVED},課號保留原號", ""]
    # 已融入的堂不列(只留未融入與不確定);整個單元都融入就不出現,小計仍是完整數字
    listed = [i for i in items if not i["state"].startswith("已融入")]
    headed = set()
    for i in listed:
        out.append(f"### {i['code']} {i['title']}")
        if i["number"] not in headed:
            headed.add(i["number"])
            done, unsure, missing = tally([x for x in items if x["number"] == i["number"]])
            out.append(f"- 單元:{i['unit_name']}|已融入 {done}、不確定 {unsure}、未融入 {missing}")
        out.append(f"- 融入:{i['state']}")
        out += [f"- {names[k]}:{x['text']}" for k, x in i["slots"].items() if x["text"]]
        for label, field in (("本機", "db"), ("草稿", "draft"), ("發佈", "pub")):
            which = [names[k] for k, x in i["slots"].items() if x[field]]
            if which:
                out.append(f"- {label}:{'、'.join(which)}版")
        if i["linked"]:
            out.append(f"- 對應:{'、'.join(i['linked'])}")
        if i["note"]:
            out.append(f"- 備註:{i['note']}")
        if not ok:
            out.append(f"- 草稿:{NA}")

    done, unsure, missing = tally(items)
    out += ["", "## 全課程融入小計", "",
            f"- 合計 {len(items)} 堂:已融入 {done}、不確定 {unsure}、未融入 {missing}",
            f"- 已融入 {done} 堂是融入堂數,刪掉實體檔不會減少;逐堂表只列不確定與未融入,共 {len(listed)} 堂",
            f"- {files_note};全部 {len(slots)} 版目前實體檔剩 {meta['fc_file']} 支"]
    for number in dict.fromkeys(i["number"] for i in items):
        mine = [x for x in items if x["number"] == number]
        done, unsure, missing = tally(mine)
        out.append(f"- {mine[0]['unit_name']}:{len(mine)} 堂,已融入 {done}、不確定 {unsure}、未融入 {missing}")

    out += ["", "## 研發腳本", "",
            "- 全課程大綱以外的研發課程腳本;沒寫「檔」= 本機有實體檔(web/src/content/live/ 下同路徑)",
            f"- 另有演員示範、互動示範、繪本、跟讀等非課程腳本 {demos} 支未逐支列出", ""]
    for r in labs:
        out.append(f"### {r['path']}" + (f" {r['title']}" if r["title"] else ""))
        if not r["disk"]:
            out.append("- 檔:無")
        for label, value in (("本機", r["db"]), ("草稿", r["draft"]), ("發佈", "公開" if r["pub"] else ""),
                             ("對應", "、".join(r["lessons"]))):
            if value:
                out.append(f"- {label}:{value}")
    return "\n".join(out) + "\n"


def main():
    ap = argparse.ArgumentParser(description="產生課程清單(唯讀)")
    ap.add_argument("-o", "--out", help="輸出檔;不給就印到標準輸出")
    ap.add_argument("--cli", default=DEFAULT_CLI, help="evoleap CLI 執行檔")
    ap.add_argument("--local", default=os.environ.get("EVOLEAP_LOCAL_API") or "http://localhost:8190",
                    help="本機後端網址")
    a = ap.parse_args()
    if not re.fullmatch(r"https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?/?", a.local):
        raise SystemExit("--local 只接受本機後端(localhost、127.0.0.1、[::1])")
    text = build(a.cli, a.local.rstrip("/"))
    if a.out:
        pathlib.Path(a.out).write_text(text)
        print(f"已寫入 {a.out}({len(text)} 字)", file=sys.stderr)
    else:
        sys.stdout.write(text)


if __name__ == "__main__":
    main()
