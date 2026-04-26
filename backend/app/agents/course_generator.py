"""Bridge Course Generator Agent.

Designs a short, *real* bridge course for a youth: each module has
learning outcomes, key concepts, lesson bodies (not just titles),
step-by-step exercises with rubrics, and a self-check quiz.

Primary path uses OpenRouter LLM. If the LLM is unavailable the
deterministic synthesizer produces a structurally-equivalent course so the
demo never breaks.
"""
from typing import Any

from ..services.openrouter import chat_json, OpenRouterError


SYSTEM = """You are the Bridge Course Designer Agent inside Lumen.

You design short, hands-on bridge courses that take a youth from
"near-match" to hire-ready in 7–21 days. Each course has 3–5 modules and
each module is a *real* lesson, not a title — written so a 19-year-old can
follow it on a phone with a shared computer.

Every module must contain:
- 2–3 concrete learning outcomes (what they can do at the end)
- 4–6 key concepts, each with a 1-sentence plain-language explanation
- 2–3 lessons. Each lesson has:
    * a 3–5 sentence summary that actually teaches the concept (not just a title)
    * 4–6 key_points (bullet-style facts the youth should remember)
    * a worked_example: a small, concrete walkthrough with realistic numbers,
      sample sheets, sample dialogue, etc.
    * a practice_question: short Q with the answer
- 1–2 exercises. Each exercise has:
    * an objective (1 sentence)
    * a setup line (what they need before starting — free tools only)
    * 5–10 numbered steps that are concrete, copy-pasteable instructions
      (e.g. "In E2, type =C2*D2 and drag down to E51"). No vague prompts.
    * an expected_output (what success looks like)
    * a rubric (3 bullets to self-check)
    * a deliverable (screenshot, video, written response, sheet link)
    * time_estimate in minutes
- A 3-question multiple-choice quiz, with the correct answer index.

Hard rules:
- Free tools only (Google Sheets, free trials, WhatsApp, free YouTube
  resources, etc.). Total estimated_cost should be 0 unless absolutely
  necessary. No paid certifications.
- Tailor names, sample data, and exercise context to the youth's region
  and target route — e.g. tailoring shop in Lucknow, M-Pesa kiosk in
  Nairobi, care home in Manchester.
- Use the youth's primary language for sample text where natural.
- Return STRICT JSON, no prose."""


SCHEMA_HINT = """Return JSON in EXACTLY this shape:
{
  "title": "E-commerce Operations Bridge",
  "tagline": "10-day plan to close 3 skill gaps for Asha.",
  "total_days": 10,
  "estimated_cost": 0,
  "modules": [
    {
      "name": "Excel reporting essentials",
      "covers": ["Basic Excel"],
      "duration_days": 3,
      "summary": "Build the daily reporting muscle every operations role needs.",
      "learning_outcomes": [
        "Calculate totals, averages, and counts across a list of products",
        "Build a pivot summary by product category",
        "Use VLOOKUP to combine two sheets by SKU"
      ],
      "prerequisites": ["A phone or shared computer with internet"],
      "key_concepts": [
        {"term": "Cell reference", "explanation": "The address of a cell — A1 means column A, row 1."},
        {"term": "Formula", "explanation": "An expression starting with = that calculates a value."}
      ],
      "lessons": [
        {
          "title": "SUM, AVERAGE, COUNTIF basics",
          "duration_min": 30,
          "summary": "These three formulas cover 80% of daily reporting work. SUM totals a range, AVERAGE finds the mean, and COUNTIF counts cells that match a condition like 'over 500'. Together they let you report stock value, average price, and how many products are premium without doing the maths by hand.",
          "key_points": [
            "Every formula starts with =",
            "Ranges use a colon: A1:A10 means cells A1 through A10",
            "COUNTIF takes a condition in quotes, like \\\">500\\\"",
            "Drag the bottom-right corner to copy a formula down a column"
          ],
          "worked_example": "Suppose a tailoring shop has prices in B2:B6 of ₹400, ₹600, ₹350, ₹900, ₹500. Total: =SUM(B2:B6) gives ₹2,750. Average: =AVERAGE(B2:B6) gives ₹550. Count of premium items above ₹500: =COUNTIF(B2:B6, \\\">500\\\") gives 2.",
          "practice_question": {
            "q": "Which formula counts items in C2:C20 priced above 1000?",
            "a": "=COUNTIF(C2:C20, \\\">1000\\\")"
          }
        }
      ],
      "exercises": [
        {
          "title": "Build a 50-row product catalogue with summary cells",
          "objective": "Practise SUM, AVERAGE and COUNTIF on a realistic product list.",
          "time_estimate": 60,
          "setup": "Open sheets.google.com on a phone or browser. No paid software needed.",
          "steps": [
            "Create headers in row 1: SKU, Product, Stock, Price, Total Value",
            "Fill 50 rows of sample products (use your local shop or family business if you have one)",
            "In E2, type =C2*D2 and drag down to E51 so every row shows total value",
            "In B53, type 'Total stock' and in C53 type =SUM(C2:C51)",
            "In B54, type 'Average price' and in C54 type =AVERAGE(D2:D51)",
            "In B55, type 'Premium items' and in C55 type =COUNTIF(D2:D51, \\\">500\\\")"
          ],
          "expected_output": "A sheet where every row has a total value, plus three summary rows showing total stock, average price, and premium-product count.",
          "rubric": [
            "All 50 rows filled with data",
            "All four formulas working without #ERROR or #VALUE",
            "Summary cells make sense relative to the data"
          ],
          "deliverable": "Screenshot of the full sheet + a 30-second voice note explaining each summary cell"
        }
      ],
      "quiz": [
        {
          "q": "Which formula totals the values in C2 to C20?",
          "options": ["=ADD(C2:C20)", "=SUM(C2:C20)", "=TOTAL(C2:C20)"],
          "answer": 1
        }
      ]
    }
  ],
  "final_proof_task": "Update a 50-row product sheet for a real (or mock) shop. Record a 60-second voice note walking through what every summary cell tells you, and save it as your first Skill Passport proof."
}"""


async def run(
    *,
    youth_name: str,
    route_title: str,
    region_label: str,
    languages: list[str],
    missing_skills: list[str],
    bridge_steps: list[str],
) -> dict[str, Any]:
    user = (
        f"Youth: {youth_name}\n"
        f"Region: {region_label}\n"
        f"Languages: {', '.join(languages) or 'unspecified'}\n"
        f"Target route: {route_title}\n"
        f"Missing skills: {missing_skills}\n"
        f"Existing bridge steps suggested by Route Optimizer: {bridge_steps}\n\n"
        f"Tailor the modules to this region and route — use names, sample data, "
        f"sample dialogue and contexts a {region_label} learner would recognise.\n\n"
        f"{SCHEMA_HINT}"
    )
    try:
        result = await chat_json(SYSTEM, user, temperature=0.45, max_tokens=4500)
        if not isinstance(result, dict) or not result.get("modules"):
            raise OpenRouterError("LLM returned no modules")
        return result
    except Exception:
        return synthesize(
            youth_name=youth_name,
            route_title=route_title,
            languages=languages,
            missing_skills=missing_skills,
            bridge_steps=bridge_steps,
        )


# ----- Deterministic fallback -----

_LANG_HINT = {
    "Hindi": "If you write in Hindi, use Devanagari for the body but keep technical terms in English.",
    "Swahili": "Mix English and Swahili naturally — most office software is in English but customers use Swahili.",
    "English": "Write in clear, simple English — short sentences.",
}


def synthesize(
    *,
    youth_name: str,
    route_title: str,
    languages: list[str],
    missing_skills: list[str],
    bridge_steps: list[str],
) -> dict[str, Any]:
    primary_lang = (languages or ["English"])[0]
    skills = (missing_skills or ["Core domain skill"])[:4]
    days_per_module = 3
    total_days = max(7, len(skills) * days_per_module)

    modules: list[dict[str, Any]] = [
        _module_for_skill(skill, route_title, primary_lang) for skill in skills
    ]

    return {
        "title": f"{route_title} Bridge Course",
        "tagline": (
            f"{total_days}-day plan to close {len(skills)} skill gap"
            f"{'s' if len(skills) > 1 else ''} for {youth_name}."
        ),
        "total_days": total_days,
        "estimated_cost": 0,
        "modules": modules,
        "final_proof_task": (
            f"Record a 60-second video where you walk through doing the most-frequent "
            f"day-one task of a {route_title}. Save it to your Skill Passport as your "
            f"first verified proof."
        ),
    }


def _module_for_skill(skill: str, route_title: str, primary_lang: str) -> dict[str, Any]:
    skill_lower = skill.lower()
    return {
        "name": f"{skill} essentials",
        "covers": [skill],
        "duration_days": 3,
        "summary": (
            f"Build practical {skill_lower} grounded in real {route_title.lower()} "
            f"tasks — the kind a junior would do on day one."
        ),
        "learning_outcomes": [
            f"Use {skill_lower} confidently on a real-world task without supervision",
            f"Spot common mistakes in {skill_lower} and fix them",
            f"Produce one piece of proof that an employer can verify",
        ],
        "prerequisites": [
            "A phone or shared computer with internet",
            "WhatsApp or email to submit your proof",
        ],
        "key_concepts": [
            {
                "term": f"What {skill_lower} actually is",
                "explanation": (
                    f"{skill} is the practical ability to {_action_for(skill_lower)} "
                    f"in a way that an employer can rely on — not the textbook definition."
                ),
            },
            {
                "term": "Day-one usage",
                "explanation": (
                    f"In a {route_title}, you'll use {skill_lower} every working day "
                    f"to keep your team moving."
                ),
            },
            {
                "term": "Common mistakes",
                "explanation": (
                    f"Most beginners get {skill_lower} wrong by skipping checks. "
                    f"You'll learn the 3 checks that prevent 90% of errors."
                ),
            },
        ],
        "lessons": [
            {
                "title": f"{skill}: the absolute basics",
                "duration_min": 30,
                "summary": (
                    f"This lesson covers what {skill_lower} means in the context of a "
                    f"{route_title}. We'll start from a simple, realistic example, then "
                    f"layer in the small details that turn a beginner into someone an "
                    f"employer trusts. {_LANG_HINT.get(primary_lang, '')}"
                ),
                "key_points": [
                    f"{skill} is mostly about doing one thing carefully, repeatedly",
                    "Always double-check your work before submitting",
                    "Save your work in a clearly labelled folder",
                    "If you don't know what to do, ask in writing — keep a record",
                ],
                "worked_example": (
                    f"Imagine your manager asks you to use {skill_lower} on a small task "
                    f"first thing in the morning. You'd start by reading the brief, "
                    f"checking what tools you have, doing the task, then sending a quick "
                    f"WhatsApp message: 'Done — here's the result. Anything to fix?'"
                ),
                "practice_question": {
                    "q": f"What's the first thing to do before applying {skill_lower}?",
                    "a": "Read the brief carefully and confirm what's being asked.",
                },
            },
            {
                "title": f"Applied {skill_lower} on a real-world example",
                "duration_min": 45,
                "summary": (
                    f"Now we apply the basics to a realistic {route_title} scenario "
                    f"so you can see what good looks like. Watch how each step builds on "
                    f"the previous one — this is the rhythm to copy."
                ),
                "key_points": [
                    "Real tasks are rarely perfect — expect missing data",
                    "It's faster to ask one good question than guess 3 times",
                    "Small steps + frequent check-ins beat one big effort",
                ],
                "worked_example": (
                    f"You're handed an incomplete brief for a {route_title} task. Instead "
                    f"of guessing, you list 3 specific questions, send them on WhatsApp, "
                    f"and start on the parts you do know. By the time the answers arrive, "
                    f"you've done 60% of the work."
                ),
                "practice_question": {
                    "q": f"You're missing one detail to apply {skill_lower}. What do you do?",
                    "a": "Ask a specific written question while doing the parts you can.",
                },
            },
        ],
        "exercises": [
            {
                "title": f"30-minute drill: apply {skill_lower} end-to-end",
                "objective": (
                    f"Practise {skill_lower} on a realistic {route_title} task, "
                    f"start to finish, in one sitting."
                ),
                "time_estimate": 30,
                "setup": "Free tools only. Use any device you already have.",
                "steps": [
                    f"Read the situation brief at the bottom of this exercise carefully.",
                    f"Open a free tool that fits the task (Google Sheets, WhatsApp, "
                    f"camera, or pen and paper).",
                    f"Spend 5 minutes planning your approach in 3 short bullet notes.",
                    f"Do the task — don't worry about perfection.",
                    f"Spend 5 minutes self-reviewing: spot one thing you'd improve.",
                    f"Capture proof: a screenshot, a photo, or a short voice note.",
                    f"Annotate one decision you made and why.",
                ],
                "expected_output": (
                    f"A piece of work that a friendly manager could glance at and say "
                    f"\"yes, this person can do this on day one\"."
                ),
                "rubric": [
                    "The task is finished, even if imperfect",
                    "Your annotation explains one decision in plain language",
                    "The proof is clear enough to read on a phone screen",
                ],
                "deliverable": "Screenshot or photo + 1-line annotation",
            },
            {
                "title": f"Mini case study in {primary_lang}",
                "objective": (
                    f"Show you can explain {skill_lower} in your own words — useful "
                    f"in interviews."
                ),
                "time_estimate": 20,
                "setup": "WhatsApp, notes app, or paper.",
                "steps": [
                    f"Write 5 sentences in {primary_lang} explaining how you'd use "
                    f"{skill_lower} on day one of a {route_title} role.",
                    "Keep each sentence under 20 words.",
                    "Use one concrete example (a real shop, a real customer, etc.).",
                    "End with what you'd do if something goes wrong.",
                    "Read it aloud once — does it sound natural?",
                ],
                "expected_output": "5 short sentences saved as a note or sent as a WhatsApp draft to yourself.",
                "rubric": [
                    "Sentences are clear and short",
                    "At least one concrete example",
                    "Includes a fallback for when things go wrong",
                ],
                "deliverable": "5-sentence written response",
            },
        ],
        "quiz": [
            {
                "q": f"What's the first thing to do when given a {skill_lower} task?",
                "options": [
                    "Start working immediately",
                    "Read the brief and confirm what's being asked",
                    "Ask a friend to do it for you",
                ],
                "answer": 1,
            },
            {
                "q": f"What's the best way to handle missing information?",
                "options": [
                    "Guess and hope it works",
                    "Wait until everything is clear",
                    "Ask one specific written question while doing what you can",
                ],
                "answer": 2,
            },
            {
                "q": f"Why does proof matter for {skill_lower}?",
                "options": [
                    "So you can show employers you can actually do it",
                    "So you have homework",
                    "It doesn't really matter",
                ],
                "answer": 0,
            },
        ],
    }


def _action_for(skill_lower: str) -> str:
    if "excel" in skill_lower or "spreadsheet" in skill_lower or "report" in skill_lower:
        return "track, calculate, and report numbers from a list"
    if "customer" in skill_lower or "support" in skill_lower:
        return "handle a customer's question calmly and follow up clearly"
    if "inventory" in skill_lower or "stock" in skill_lower:
        return "track what's in stock and when it needs to be reordered"
    if "english" in skill_lower:
        return "communicate clearly in workplace English"
    if "soldering" in skill_lower or "repair" in skill_lower:
        return "diagnose, fix and verify the result safely"
    if "driving" in skill_lower or "route" in skill_lower:
        return "plan and complete a journey on time"
    if "patient" in skill_lower or "care" in skill_lower:
        return "support a vulnerable person with dignity and care"
    if "site safety" in skill_lower or "safety" in skill_lower:
        return "spot and prevent the most common hazards"
    return "carry out the task end-to-end with quality you'd be proud of"
