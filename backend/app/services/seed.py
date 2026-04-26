"""Seed data: a multi-country opportunity dataset for Lumen.

Spans India (Lucknow, Sitapur, Bengaluru Urban, Mumbai Suburban, Patna,
Hyderabad), Kenya (Nairobi, Mombasa, Kisumu) and the UK (Manchester,
Birmingham, Leeds). Each region carries the metrics the Development
Intelligence layer needs (skill density, access, safety, automation
exposure, training capacity, top sectors).

Seeding is idempotent: each region / employer / training provider / youth
is keyed on a natural unique field, so a redeploy adds new entries without
duplicating existing rows. To wipe and re-seed from scratch:
    docker compose down -v
"""
from sqlalchemy import select
from ..database import SessionLocal
from ..models import Region, Employer, Role, TrainingProvider, Youth


REGIONS = [
    # ---- India ----
    {
        "country": "India", "state": "Uttar Pradesh", "district": "Lucknow",
        "lat": 26.8467, "lng": 80.9462, "youth_population": 420000,
        "metrics": {
            "currency": "INR",
            "youth_pool": 420000, "employer_demand": 38000, "placed_youth": 9200,
            "skill_density": 0.62, "access_score": 0.55, "safety_score": 0.58,
            "automation_exposure": 0.32, "training_capacity": 0.5,
            "top_sectors": ["E-commerce operations", "Healthcare support", "Logistics", "Solar technician"],
        },
    },
    {
        "country": "India", "state": "Uttar Pradesh", "district": "Sitapur",
        "lat": 27.5677, "lng": 80.6826, "youth_population": 180000,
        "metrics": {
            "currency": "INR",
            "youth_pool": 180000, "employer_demand": 6200, "placed_youth": 1100,
            "skill_density": 0.71, "access_score": 0.32, "safety_score": 0.48,
            "automation_exposure": 0.41, "training_capacity": 0.22,
            "top_sectors": ["Tailoring commerce", "Mobile repair", "Agri-logistics"],
        },
    },
    {
        "country": "India", "state": "Karnataka", "district": "Bengaluru Urban",
        "lat": 12.9716, "lng": 77.5946, "youth_population": 850000,
        "metrics": {
            "currency": "INR",
            "youth_pool": 850000, "employer_demand": 142000, "placed_youth": 51000,
            "skill_density": 0.74, "access_score": 0.78, "safety_score": 0.71,
            "automation_exposure": 0.36, "training_capacity": 0.82,
            "top_sectors": ["Digital ops", "AI data ops", "Customer support", "Healthcare"],
        },
    },
    {
        "country": "India", "state": "Maharashtra", "district": "Mumbai Suburban",
        "lat": 19.1136, "lng": 72.8697, "youth_population": 920000,
        "metrics": {
            "currency": "INR",
            "youth_pool": 920000, "employer_demand": 168000, "placed_youth": 62000,
            "skill_density": 0.69, "access_score": 0.74, "safety_score": 0.62,
            "automation_exposure": 0.38, "training_capacity": 0.74,
            "top_sectors": ["Logistics", "Hospitality", "Retail", "Creative content", "Last-mile delivery"],
        },
    },
    {
        "country": "India", "state": "Bihar", "district": "Patna",
        "lat": 25.5941, "lng": 85.1376, "youth_population": 510000,
        "metrics": {
            "currency": "INR",
            "youth_pool": 510000, "employer_demand": 22000, "placed_youth": 4100,
            "skill_density": 0.68, "access_score": 0.34, "safety_score": 0.46,
            "automation_exposure": 0.28, "training_capacity": 0.31,
            "top_sectors": ["Retail", "Construction support", "Agri-logistics", "Print/Xerox", "Auto repair"],
        },
    },
    {
        "country": "India", "state": "Telangana", "district": "Hyderabad",
        "lat": 17.3850, "lng": 78.4867, "youth_population": 720000,
        "metrics": {
            "currency": "INR",
            "youth_pool": 720000, "employer_demand": 118000, "placed_youth": 39000,
            "skill_density": 0.72, "access_score": 0.71, "safety_score": 0.66,
            "automation_exposure": 0.44, "training_capacity": 0.7,
            "top_sectors": ["IT services", "Pharma support", "Customer support", "Hardware assembly"],
        },
    },

    # ---- Kenya ----
    {
        "country": "Kenya", "state": "Nairobi County", "district": "Nairobi",
        "lat": -1.2921, "lng": 36.8219, "youth_population": 740000,
        "metrics": {
            "currency": "KES",
            "youth_pool": 740000, "employer_demand": 96000, "placed_youth": 28000,
            "skill_density": 0.66, "access_score": 0.62, "safety_score": 0.55,
            "automation_exposure": 0.34, "training_capacity": 0.6,
            "top_sectors": ["Mobile money / M-Pesa ops", "BPO / call centre", "E-commerce", "Boda-boda fleets", "Hospitality"],
        },
    },
    {
        "country": "Kenya", "state": "Mombasa County", "district": "Mombasa",
        "lat": -4.0435, "lng": 39.6682, "youth_population": 280000,
        "metrics": {
            "currency": "KES",
            "youth_pool": 280000, "employer_demand": 21000, "placed_youth": 4200,
            "skill_density": 0.61, "access_score": 0.48, "safety_score": 0.52,
            "automation_exposure": 0.27, "training_capacity": 0.36,
            "top_sectors": ["Port logistics", "Hospitality", "Welding / fabrication", "Fisheries trade"],
        },
    },
    {
        "country": "Kenya", "state": "Kisumu County", "district": "Kisumu",
        "lat": -0.0917, "lng": 34.7680, "youth_population": 210000,
        "metrics": {
            "currency": "KES",
            "youth_pool": 210000, "employer_demand": 12000, "placed_youth": 1900,
            "skill_density": 0.63, "access_score": 0.39, "safety_score": 0.5,
            "automation_exposure": 0.26, "training_capacity": 0.31,
            "top_sectors": ["Agri-trade", "Boda-boda repair", "Cybercafe / data entry", "Fish supply chain"],
        },
    },

    # ---- United Kingdom ----
    {
        "country": "United Kingdom", "state": "England", "district": "Manchester",
        "lat": 53.4808, "lng": -2.2426, "youth_population": 165000,
        "metrics": {
            "currency": "GBP",
            "youth_pool": 165000, "employer_demand": 38000, "placed_youth": 16500,
            "skill_density": 0.58, "access_score": 0.81, "safety_score": 0.75,
            "automation_exposure": 0.46, "training_capacity": 0.78,
            "top_sectors": ["Retail", "Health & social care", "Hospitality", "Tech apprenticeships", "Logistics"],
        },
    },
    {
        "country": "United Kingdom", "state": "England", "district": "Birmingham",
        "lat": 52.4862, "lng": -1.8904, "youth_population": 198000,
        "metrics": {
            "currency": "GBP",
            "youth_pool": 198000, "employer_demand": 41000, "placed_youth": 17800,
            "skill_density": 0.6, "access_score": 0.76, "safety_score": 0.7,
            "automation_exposure": 0.43, "training_capacity": 0.74,
            "top_sectors": ["Health & social care", "Logistics / warehousing", "Retail", "Construction trades"],
        },
    },
    {
        "country": "United Kingdom", "state": "England", "district": "Leeds",
        "lat": 53.8008, "lng": -1.5491, "youth_population": 138000,
        "metrics": {
            "currency": "GBP",
            "youth_pool": 138000, "employer_demand": 31000, "placed_youth": 14200,
            "skill_density": 0.61, "access_score": 0.82, "safety_score": 0.77,
            "automation_exposure": 0.42, "training_capacity": 0.79,
            "top_sectors": ["Financial services back-office", "Retail", "Tech apprenticeships", "Creative / e-commerce"],
        },
    },
]


EMPLOYERS = [
    # Lucknow
    {"name": "Awadh E-commerce Co.", "industry": "E-commerce", "district": "Lucknow", "trust_score": 82,
     "flexibility": {"accepts_no_degree": True, "non_english_ok": True, "provides_training": True}},
    {"name": "Ganga Logistics Ltd", "industry": "Logistics", "district": "Lucknow", "trust_score": 74,
     "flexibility": {"accepts_no_degree": True, "provides_training": True}},
    {"name": "Lucknow Wellness Clinics", "industry": "Healthcare support", "district": "Lucknow", "trust_score": 79,
     "flexibility": {"accepts_no_degree": True, "provides_training": True, "women_safe": True}},
    {"name": "Nawabi Foods (Tiffin Network)", "industry": "Food / D2C", "district": "Lucknow", "trust_score": 71,
     "flexibility": {"accepts_no_degree": True, "non_english_ok": True}},

    # Sitapur
    {"name": "Sitapur Solar Services", "industry": "Solar / Green tech", "district": "Sitapur", "trust_score": 78,
     "flexibility": {"accepts_no_degree": True, "provides_training": True, "women_safe": True}},
    {"name": "Sitapur Agri Mandi Network", "industry": "Agri-logistics", "district": "Sitapur", "trust_score": 68,
     "flexibility": {"accepts_no_degree": True, "non_english_ok": True}},
    {"name": "Roopkala Tailoring Cluster", "industry": "Garment / D2C", "district": "Sitapur", "trust_score": 73,
     "flexibility": {"accepts_no_degree": True, "women_safe": True, "remote_ok": True}},

    # Bengaluru
    {"name": "Bengaluru Health Network", "industry": "Healthcare support", "district": "Bengaluru Urban", "trust_score": 86,
     "flexibility": {"accepts_no_degree": False, "provides_training": True}},
    {"name": "Karnataka AI Ops", "industry": "AI data operations", "district": "Bengaluru Urban", "trust_score": 81,
     "flexibility": {"accepts_no_degree": True, "remote_ok": True, "provides_training": True}},
    {"name": "Bangalore Quick Commerce", "industry": "Last-mile delivery", "district": "Bengaluru Urban", "trust_score": 70,
     "flexibility": {"accepts_no_degree": True}},
    {"name": "Cubbon Customer Cloud", "industry": "Customer support", "district": "Bengaluru Urban", "trust_score": 83,
     "flexibility": {"accepts_no_degree": True, "remote_ok": True, "provides_training": True}},
    {"name": "Indiranagar Studios", "industry": "Creative / content", "district": "Bengaluru Urban", "trust_score": 75,
     "flexibility": {"accepts_no_degree": True, "remote_ok": True}},

    # Mumbai
    {"name": "Mumbai Logistics Hub", "industry": "Logistics", "district": "Mumbai Suburban", "trust_score": 78,
     "flexibility": {"accepts_no_degree": True, "provides_training": True}},
    {"name": "Andheri Hospitality Group", "industry": "Hospitality", "district": "Mumbai Suburban", "trust_score": 72,
     "flexibility": {"accepts_no_degree": True, "provides_training": True}},
    {"name": "Bandra Boutique Collective", "industry": "Fashion / e-commerce", "district": "Mumbai Suburban", "trust_score": 80,
     "flexibility": {"accepts_no_degree": True, "remote_ok": True, "women_safe": True}},
    {"name": "Mumbai Quick Commerce", "industry": "Last-mile delivery", "district": "Mumbai Suburban", "trust_score": 69,
     "flexibility": {"accepts_no_degree": True}},

    # Patna
    {"name": "Patna Retail Mart", "industry": "Retail", "district": "Patna", "trust_score": 70,
     "flexibility": {"accepts_no_degree": True, "non_english_ok": True}},
    {"name": "Bihar Print Network", "industry": "Print / digital services", "district": "Patna", "trust_score": 67,
     "flexibility": {"accepts_no_degree": True}},
    {"name": "Patna Healthcare Assistants Co-op", "industry": "Healthcare support", "district": "Patna", "trust_score": 75,
     "flexibility": {"accepts_no_degree": True, "provides_training": True, "women_safe": True}},

    # Hyderabad
    {"name": "Hyderabad Hardware Assembly", "industry": "Electronics manufacturing", "district": "Hyderabad", "trust_score": 76,
     "flexibility": {"accepts_no_degree": True, "provides_training": True}},
    {"name": "Charminar Pharma Logistics", "industry": "Pharma support", "district": "Hyderabad", "trust_score": 79,
     "flexibility": {"accepts_no_degree": False, "provides_training": True, "women_safe": True}},
    {"name": "HiTech City BPO", "industry": "Customer support", "district": "Hyderabad", "trust_score": 82,
     "flexibility": {"accepts_no_degree": True, "remote_ok": True, "provides_training": True}},

    # Nairobi
    {"name": "Nairobi M-Pesa Agents Ltd", "industry": "Mobile money ops", "district": "Nairobi", "trust_score": 77,
     "flexibility": {"accepts_no_degree": True, "non_english_ok": True}},
    {"name": "Nairobi Call Cloud", "industry": "BPO / call centre", "district": "Nairobi", "trust_score": 83,
     "flexibility": {"accepts_no_degree": True, "remote_ok": True, "provides_training": True}},
    {"name": "Westlands E-Commerce", "industry": "E-commerce", "district": "Nairobi", "trust_score": 75,
     "flexibility": {"accepts_no_degree": True, "provides_training": True, "women_safe": True}},

    # Mombasa
    {"name": "Mombasa Port Operations", "industry": "Port logistics", "district": "Mombasa", "trust_score": 80,
     "flexibility": {"accepts_no_degree": True, "provides_training": True}},
    {"name": "Coastal Hospitality Co.", "industry": "Hospitality", "district": "Mombasa", "trust_score": 73,
     "flexibility": {"accepts_no_degree": True, "provides_training": True}},

    # Kisumu
    {"name": "Lakeside Agri Trade", "industry": "Agri-trade", "district": "Kisumu", "trust_score": 71,
     "flexibility": {"accepts_no_degree": True, "non_english_ok": True}},

    # Manchester
    {"name": "Manchester Care Network", "industry": "Health & social care", "district": "Manchester", "trust_score": 84,
     "flexibility": {"accepts_no_degree": True, "provides_training": True, "women_safe": True}},
    {"name": "Greater Manchester Tech Apprenticeships", "industry": "Tech apprenticeships", "district": "Manchester", "trust_score": 88,
     "flexibility": {"accepts_no_degree": True, "provides_training": True}},
    {"name": "Northern Retail Group", "industry": "Retail", "district": "Manchester", "trust_score": 76,
     "flexibility": {"accepts_no_degree": True, "provides_training": True}},

    # Birmingham
    {"name": "Birmingham Care Homes", "industry": "Health & social care", "district": "Birmingham", "trust_score": 82,
     "flexibility": {"accepts_no_degree": True, "provides_training": True, "women_safe": True}},
    {"name": "Midlands Warehouse Solutions", "industry": "Logistics / warehousing", "district": "Birmingham", "trust_score": 74,
     "flexibility": {"accepts_no_degree": True, "provides_training": True}},

    # Leeds
    {"name": "Leeds Financial Back-Office", "industry": "Financial services back-office", "district": "Leeds", "trust_score": 86,
     "flexibility": {"accepts_no_degree": True, "provides_training": True}},
    {"name": "Yorkshire E-Commerce", "industry": "E-commerce", "district": "Leeds", "trust_score": 78,
     "flexibility": {"accepts_no_degree": True, "remote_ok": True, "provides_training": True}},
]


TRAINING = [
    # Lucknow
    {"name": "NSDC Logistics Bridge", "district": "Lucknow",
     "skills_offered": ["Inventory software", "Excel reporting", "Order tracking"],
     "duration_days": 14, "cost": 1500, "placement_rate": 0.62},
    {"name": "Digital Sales Bootcamp", "district": "Lucknow",
     "skills_offered": ["Social media marketing", "WhatsApp commerce", "Product listing"],
     "duration_days": 21, "cost": 2000, "placement_rate": 0.55},
    {"name": "Awadh Healthcare Aide Program", "district": "Lucknow",
     "skills_offered": ["Patient handling", "Vital signs basics", "Hindi clinical communication"],
     "duration_days": 28, "cost": 1200, "placement_rate": 0.66},

    # Sitapur
    {"name": "Sitapur Repair Academy", "district": "Sitapur",
     "skills_offered": ["Mobile repair", "Solar panel basics", "EV battery diagnostics"],
     "duration_days": 30, "cost": 800, "placement_rate": 0.7},
    {"name": "Roopkala Garment Skilling", "district": "Sitapur",
     "skills_offered": ["Pattern making", "WhatsApp orders", "Digital catalogue"],
     "duration_days": 21, "cost": 500, "placement_rate": 0.58},

    # Bengaluru
    {"name": "Bengaluru AI Data Ops", "district": "Bengaluru Urban",
     "skills_offered": ["Data annotation", "Quality review", "Workflow tools"],
     "duration_days": 18, "cost": 0, "placement_rate": 0.71},
    {"name": "Cubbon Customer Cloud Academy", "district": "Bengaluru Urban",
     "skills_offered": ["English voice", "CRM basics", "Complaint handling"],
     "duration_days": 14, "cost": 0, "placement_rate": 0.63},

    # Mumbai
    {"name": "Mumbai Logistics Skilling", "district": "Mumbai Suburban",
     "skills_offered": ["Warehouse operations", "Last-mile dispatch", "Excel reporting"],
     "duration_days": 16, "cost": 1500, "placement_rate": 0.66},
    {"name": "Bandra Creative Bridge", "district": "Mumbai Suburban",
     "skills_offered": ["Short-form video editing", "Brand content", "Instagram growth"],
     "duration_days": 14, "cost": 1000, "placement_rate": 0.52},

    # Patna
    {"name": "Patna Retail Readiness", "district": "Patna",
     "skills_offered": ["POS basics", "Inventory tracking", "Customer handling"],
     "duration_days": 12, "cost": 600, "placement_rate": 0.55},
    {"name": "Bihar Healthcare Aide Program", "district": "Patna",
     "skills_offered": ["Patient handling", "Hindi clinical communication", "Hygiene & sanitation"],
     "duration_days": 28, "cost": 800, "placement_rate": 0.6},

    # Hyderabad
    {"name": "HiTech BPO Bridge", "district": "Hyderabad",
     "skills_offered": ["English voice", "Email writing", "CRM basics"],
     "duration_days": 14, "cost": 0, "placement_rate": 0.7},
    {"name": "Charminar Pharma Skilling", "district": "Hyderabad",
     "skills_offered": ["GMP basics", "Pharma packaging", "Cold-chain handling"],
     "duration_days": 21, "cost": 1200, "placement_rate": 0.65},

    # Nairobi
    {"name": "Nairobi BPO Academy", "district": "Nairobi",
     "skills_offered": ["English voice", "CRM basics", "Email writing"],
     "duration_days": 14, "cost": 0, "placement_rate": 0.74},
    {"name": "Ajira Digital Hub", "district": "Nairobi",
     "skills_offered": ["Online microtasking", "Data entry", "Digital marketing"],
     "duration_days": 21, "cost": 0, "placement_rate": 0.6},

    # Mombasa
    {"name": "Mombasa TVET Welding", "district": "Mombasa",
     "skills_offered": ["Welding", "Fabrication safety", "Blueprint reading"],
     "duration_days": 35, "cost": 4000, "placement_rate": 0.68},

    # Kisumu
    {"name": "Kisumu Cybercafe Skilling", "district": "Kisumu",
     "skills_offered": ["Data entry", "Spreadsheet basics", "Online forms"],
     "duration_days": 10, "cost": 0, "placement_rate": 0.5},

    # UK
    {"name": "Manchester Health & Social Care Apprenticeship", "district": "Manchester",
     "skills_offered": ["Patient handling", "Care planning basics", "Safeguarding"],
     "duration_days": 90, "cost": 0, "placement_rate": 0.85},
    {"name": "Greater Manchester Digital Apprenticeship", "district": "Manchester",
     "skills_offered": ["IT support", "Spreadsheet basics", "Customer service"],
     "duration_days": 90, "cost": 0, "placement_rate": 0.78},
    {"name": "Birmingham Warehouse Forklift School", "district": "Birmingham",
     "skills_offered": ["Forklift operation", "Warehouse safety", "Stock control"],
     "duration_days": 21, "cost": 0, "placement_rate": 0.72},
    {"name": "Leeds Financial Back-Office Bridge", "district": "Leeds",
     "skills_offered": ["Excel reporting", "Reconciliation basics", "Customer email tone"],
     "duration_days": 28, "cost": 0, "placement_rate": 0.74},
]


# ---- Youth profiles -------------------------------------------------------
# Each profile has a realistic intake, a hand-crafted Skill DNA, barriers,
# and a work_readiness score. These map cleanly onto the seeded employers
# so candidate-matching produces interesting variety on first boot.

SAMPLE_YOUTH = [
    # ============================== LUCKNOW ==============================
    {
        "name": "Asha Verma", "age": 19, "gender": "female", "district": "Lucknow",
        "languages": ["Hindi", "English"],
        "raw_intake": "I help my mother run her tailoring business. I take WhatsApp orders, manage payments, click product photos and edit them on my phone, and reply to customers all day. I also help my younger brother with school maths.",
        "skill_dna": {
            "detected": [
                {"skill": "WhatsApp commerce", "confidence": 0.92, "evidence": "Takes WhatsApp orders daily", "formal_label": "Digital sales"},
                {"skill": "Customer handling", "confidence": 0.9, "evidence": "Replies to customers all day", "formal_label": "Retail customer service"},
                {"skill": "Product photography", "confidence": 0.78, "evidence": "Clicks and edits product photos", "formal_label": "E-commerce content"},
                {"skill": "Cash handling", "confidence": 0.8, "evidence": "Manages payments", "formal_label": "Basic accounting"},
                {"skill": "Tutoring", "confidence": 0.7, "evidence": "Helps brother with maths", "formal_label": "Peer tutoring"},
            ],
            "invisible_translation": [
                {"informal": "Helps mother with tailoring business",
                 "formal": ["Retail operations", "Local sales", "Trust-based commerce"],
                 "business_value": "Live commerce experience with real customers."},
            ],
            "summary": "Asha demonstrates strong digital commerce, customer handling, and content creation experience.",
            "work_readiness": 0.78,
        },
        "barriers": {"barriers": [
            {"code": "transport", "severity": "med", "note": "Cannot travel more than ~7 km"},
            {"code": "language", "severity": "low", "note": "Hindi-first; conversational English only"},
        ], "supports_needed": ["Hindi-first workplace", "Local commute"]},
        "work_readiness": 0.78,
    },
    {
        "name": "Ravi Singh", "age": 21, "gender": "male", "district": "Lucknow",
        "languages": ["Hindi"],
        "raw_intake": "I repair mobile phones at a small shop in Aminabad. I have done this for 3 years. I also sell second-hand phones online sometimes. I want to earn more money.",
        "skill_dna": {
            "detected": [
                {"skill": "Mobile repair", "confidence": 0.95, "evidence": "3 years repair experience", "formal_label": "Electronics repair technician"},
                {"skill": "Local sales", "confidence": 0.78, "evidence": "Sells second-hand phones online", "formal_label": "Resale operations"},
                {"skill": "Customer handling", "confidence": 0.7, "evidence": "Daily shop interaction", "formal_label": "Retail customer service"},
            ],
            "invisible_translation": [
                {"informal": "Sells second-hand phones online",
                 "formal": ["Online resale", "Digital sales"],
                 "business_value": "Comfortable transacting on digital platforms."},
            ],
            "summary": "Ravi is a strong technician with practical electronics experience and digital sales exposure.",
            "work_readiness": 0.82,
        },
        "barriers": {"barriers": [
            {"code": "documents", "severity": "low", "note": "Has Aadhaar but no formal certificates"},
        ], "supports_needed": ["Skill certification"]},
        "work_readiness": 0.82,
    },
    {
        "name": "Saurabh Pandey", "age": 20, "gender": "male", "district": "Lucknow",
        "languages": ["Hindi", "English"],
        "raw_intake": "I deliver parcels for a quick-commerce app in Lucknow. I know every gully in Indira Nagar and Gomti Nagar. I want to move into operations or warehouse work, not always be on a bike.",
        "skill_dna": {
            "detected": [
                {"skill": "Last-mile dispatch", "confidence": 0.88, "evidence": "Daily quick-commerce deliveries", "formal_label": "Logistics operations"},
                {"skill": "Route knowledge", "confidence": 0.9, "evidence": "Knows Indira / Gomti Nagar", "formal_label": "Local logistics"},
                {"skill": "App fluency", "confidence": 0.78, "evidence": "Works on delivery apps", "formal_label": "Digital tools"},
                {"skill": "Customer handling", "confidence": 0.65, "evidence": "Daily handoffs", "formal_label": "Retail customer service"},
            ],
            "invisible_translation": [
                {"informal": "Knows every gully",
                 "formal": ["Route optimisation", "Local geographic knowledge"],
                 "business_value": "Drop-in dispatch coordinator candidate."},
            ],
            "summary": "Saurabh is an experienced last-mile rider ready to step into warehouse or dispatch operations.",
            "work_readiness": 0.71,
        },
        "barriers": {"barriers": [], "supports_needed": ["Excel basics", "Inventory software bridge"]},
        "work_readiness": 0.71,
    },
    {
        "name": "Neha Tiwari", "age": 19, "gender": "female", "district": "Lucknow",
        "languages": ["Hindi", "English"],
        "raw_intake": "I tutor 6 children from my colony for class 5 to 8. I prepare worksheets, mark homework, and message parents on WhatsApp every Sunday with progress notes. I'm in second year of B.A.",
        "skill_dna": {
            "detected": [
                {"skill": "Teaching / tutoring", "confidence": 0.9, "evidence": "Tutors 6 children regularly", "formal_label": "Peer tutoring"},
                {"skill": "Lesson planning", "confidence": 0.78, "evidence": "Prepares worksheets", "formal_label": "Curriculum design"},
                {"skill": "Parent communication", "confidence": 0.8, "evidence": "Weekly WhatsApp progress notes", "formal_label": "Stakeholder communication"},
                {"skill": "Reliability", "confidence": 0.85, "evidence": "Consistent weekly cadence", "formal_label": "Punctuality"},
            ],
            "invisible_translation": [
                {"informal": "Worksheets + progress notes",
                 "formal": ["Documentation", "Reporting cadence"],
                 "business_value": "Naturally writes structured progress reports."},
            ],
            "summary": "Neha is articulate, reliable, and disciplined — ready for customer support or back-office work.",
            "work_readiness": 0.74,
        },
        "barriers": {"barriers": [
            {"code": "mobility", "severity": "low", "note": "Family prefers nearby work"},
        ], "supports_needed": ["Local or hybrid role"]},
        "work_readiness": 0.74,
    },
    {
        "name": "Aman Khan", "age": 22, "gender": "male", "district": "Lucknow",
        "languages": ["Hindi", "Urdu"],
        "raw_intake": "I run a juice and chai stall outside a college. I keep accounts in a notebook, send daily stock orders to my supplier on WhatsApp, and handle 50-60 customers a day. I never went to college.",
        "skill_dna": {
            "detected": [
                {"skill": "Cash handling", "confidence": 0.9, "evidence": "Daily stall accounts", "formal_label": "Basic accounting"},
                {"skill": "Inventory awareness", "confidence": 0.78, "evidence": "Daily stock orders", "formal_label": "Inventory management"},
                {"skill": "Customer handling", "confidence": 0.92, "evidence": "50-60 customers a day", "formal_label": "Retail customer service"},
                {"skill": "Vendor coordination", "confidence": 0.7, "evidence": "Supplier orders on WhatsApp", "formal_label": "Procurement"},
            ],
            "invisible_translation": [
                {"informal": "Notebook accounts",
                 "formal": ["Daily ledger", "Cash reconciliation"],
                 "business_value": "Sole-prop bookkeeping is a closer cousin to retail ops than people assume."},
            ],
            "summary": "Aman runs a real micro-business and can step into retail or food-ops with minimal bridge.",
            "work_readiness": 0.69,
        },
        "barriers": {"barriers": [
            {"code": "documents", "severity": "med", "note": "No formal credentials"},
        ], "supports_needed": ["Recognition of prior learning"]},
        "work_readiness": 0.69,
    },
    {
        "name": "Pooja Mishra", "age": 21, "gender": "female", "district": "Lucknow",
        "languages": ["Hindi", "English"],
        "raw_intake": "I work part-time at a beauty parlour on Mall Avenue. I also make Instagram reels for the parlour and a saree boutique nearby. I know basic editing on CapCut and InShot.",
        "skill_dna": {
            "detected": [
                {"skill": "Short-form video editing", "confidence": 0.85, "evidence": "Reels for parlour and boutique", "formal_label": "Social media content"},
                {"skill": "Beauty services", "confidence": 0.78, "evidence": "Part-time parlour role", "formal_label": "Beauty / wellness"},
                {"skill": "Brand content", "confidence": 0.7, "evidence": "Two regular clients", "formal_label": "Visual communication"},
                {"skill": "Customer handling", "confidence": 0.82, "evidence": "Salon clientele", "formal_label": "Retail customer service"},
            ],
            "invisible_translation": [
                {"informal": "Reels for two local businesses",
                 "formal": ["Content calendar", "Brand-specific creative"],
                 "business_value": "Already manages two creative accounts in parallel."},
            ],
            "summary": "Pooja blends beauty-services experience with hands-on social-media content creation.",
            "work_readiness": 0.7,
        },
        "barriers": {"barriers": [
            {"code": "safety", "severity": "low", "note": "Prefers women-friendly workplace"},
        ], "supports_needed": ["Women-safe workplace"]},
        "work_readiness": 0.7,
    },
    {
        "name": "Rohit Yadav", "age": 18, "gender": "male", "district": "Lucknow",
        "languages": ["Hindi"],
        "raw_intake": "Father runs a tiffin service. I take all orders on WhatsApp, plan the daily route for our delivery boy, and update menu cards. I just finished class 12 commerce.",
        "skill_dna": {
            "detected": [
                {"skill": "WhatsApp commerce", "confidence": 0.88, "evidence": "Manages all tiffin orders", "formal_label": "Digital sales"},
                {"skill": "Route planning", "confidence": 0.78, "evidence": "Daily delivery routes", "formal_label": "Logistics planning"},
                {"skill": "Menu / catalogue management", "confidence": 0.72, "evidence": "Updates menu cards", "formal_label": "Catalogue ops"},
                {"skill": "Basic accounting", "confidence": 0.66, "evidence": "Class 12 commerce", "formal_label": "Bookkeeping basics"},
            ],
            "invisible_translation": [
                {"informal": "Plans daily delivery route",
                 "formal": ["Route optimisation", "Logistics planning"],
                 "business_value": "Already does the work of a junior dispatch coordinator."},
            ],
            "summary": "Rohit has hands-on small-business operations experience.",
            "work_readiness": 0.66,
        },
        "barriers": {"barriers": [], "supports_needed": ["Excel reporting"]},
        "work_readiness": 0.66,
    },
    {
        "name": "Iqbal Ahmed", "age": 23, "gender": "male", "district": "Lucknow",
        "languages": ["Hindi", "Urdu"],
        "raw_intake": "I run a small two-wheeler repair shop. 4 years experience. I know engines, wiring, and basic diagnostics on petrol bikes. Never touched solar or EV but I am a fast learner.",
        "skill_dna": {
            "detected": [
                {"skill": "Two-wheeler mechanics", "confidence": 0.95, "evidence": "4 years repair experience", "formal_label": "Automotive technician"},
                {"skill": "Electrical diagnostics", "confidence": 0.78, "evidence": "Wiring and diagnostics", "formal_label": "Electrical troubleshooting"},
                {"skill": "Customer handling", "confidence": 0.74, "evidence": "Daily shop interaction", "formal_label": "Retail customer service"},
            ],
            "invisible_translation": [
                {"informal": "Petrol-bike diagnostics",
                 "formal": ["Vehicle electrical systems", "Adjacent EV competence"],
                 "business_value": "Closer to EV / solar technician than to a fresh trainee."},
            ],
            "summary": "Iqbal's mechanical and electrical foundation makes him a strong EV / solar bridge candidate.",
            "work_readiness": 0.75,
        },
        "barriers": {"barriers": [
            {"code": "documents", "severity": "low", "note": "No formal trade certificate"},
        ], "supports_needed": ["EV / solar bridge"]},
        "work_readiness": 0.75,
    },

    # ============================== SITAPUR ==============================
    {
        "name": "Priya Yadav", "age": 18, "gender": "female", "district": "Sitapur",
        "languages": ["Hindi"],
        "raw_intake": "I help my family with tailoring and sometimes I make Instagram reels for my cousin's clothing page. Internet is slow here. I cannot travel far because of family.",
        "skill_dna": {
            "detected": [
                {"skill": "Short-form video editing", "confidence": 0.8, "evidence": "Makes Instagram reels", "formal_label": "Social media content"},
                {"skill": "Tailoring", "confidence": 0.85, "evidence": "Helps with family tailoring", "formal_label": "Garment production"},
                {"skill": "Visual communication", "confidence": 0.7, "evidence": "Reels for clothing page", "formal_label": "Brand content"},
            ],
            "invisible_translation": [
                {"informal": "Makes reels for cousin's clothing page",
                 "formal": ["Social media marketing", "Short-form video editing", "Product positioning"],
                 "business_value": "Hands-on small-business marketing experience."},
            ],
            "summary": "Priya combines garment knowledge with content creation skills.",
            "work_readiness": 0.62,
        },
        "barriers": {"barriers": [
            {"code": "internet", "severity": "med", "note": "Slow internet connectivity"},
            {"code": "mobility", "severity": "high", "note": "Cannot travel far due to family"},
        ], "supports_needed": ["Remote-first work", "Local centre"]},
        "work_readiness": 0.62,
    },
    {
        "name": "Ramesh Kumar", "age": 24, "gender": "male", "district": "Sitapur",
        "languages": ["Hindi"],
        "raw_intake": "I work in the fields and also resell vegetables from neighbours through a WhatsApp group with about 80 buyers in our block. I do basic accounts in a copy.",
        "skill_dna": {
            "detected": [
                {"skill": "Agri-trade", "confidence": 0.85, "evidence": "Resells produce locally", "formal_label": "Agri-logistics"},
                {"skill": "WhatsApp commerce", "confidence": 0.82, "evidence": "Group of 80 buyers", "formal_label": "Digital sales"},
                {"skill": "Cash handling", "confidence": 0.74, "evidence": "Daily reconciliation", "formal_label": "Basic accounting"},
                {"skill": "Vendor coordination", "confidence": 0.7, "evidence": "Sources from neighbours", "formal_label": "Procurement"},
            ],
            "invisible_translation": [
                {"informal": "WhatsApp group of 80 buyers",
                 "formal": ["Customer database", "Direct-to-consumer sales channel"],
                 "business_value": "Owns and operates a real D2C channel."},
            ],
            "summary": "Ramesh runs a real produce micro-business with active customers and reconciliation.",
            "work_readiness": 0.65,
        },
        "barriers": {"barriers": [
            {"code": "internet", "severity": "med", "note": "Patchy connectivity"},
        ], "supports_needed": ["Inventory software bridge"]},
        "work_readiness": 0.65,
    },
    {
        "name": "Manju Devi", "age": 20, "gender": "female", "district": "Sitapur",
        "languages": ["Hindi"],
        "raw_intake": "I am a single mother and I sew clothes from home. I take orders from 30+ regular customers in nearby villages. I want a steady income but I cannot leave my child for long.",
        "skill_dna": {
            "detected": [
                {"skill": "Tailoring", "confidence": 0.9, "evidence": "Sews from home for 30+ customers", "formal_label": "Garment production"},
                {"skill": "Customer handling", "confidence": 0.78, "evidence": "Repeat customer base", "formal_label": "Retail customer service"},
                {"skill": "Time management", "confidence": 0.72, "evidence": "Single parent + business", "formal_label": "Self-management"},
            ],
            "invisible_translation": [
                {"informal": "30+ regular customers from villages",
                 "formal": ["Loyal customer book", "Cottage-industry production"],
                 "business_value": "Production-grade tailor with proven retention."},
            ],
            "summary": "Manju is a production-capable tailor with retention and discipline; remote/cottage roles fit best.",
            "work_readiness": 0.6,
        },
        "barriers": {"barriers": [
            {"code": "childcare", "severity": "high", "note": "Single parent — cannot work far from home"},
            {"code": "mobility", "severity": "high", "note": "Home-based only"},
        ], "supports_needed": ["Home-based / cottage role", "Childcare-aware employer"]},
        "work_readiness": 0.6,
    },
    {
        "name": "Suraj Sharma", "age": 19, "gender": "male", "district": "Sitapur",
        "languages": ["Hindi"],
        "raw_intake": "I help an electrician in our village fix solar panels and inverters. Two years of work. I know wiring and basic battery testing.",
        "skill_dna": {
            "detected": [
                {"skill": "Solar panel basics", "confidence": 0.86, "evidence": "Two years assisting electrician", "formal_label": "Solar technician"},
                {"skill": "Electrical diagnostics", "confidence": 0.78, "evidence": "Wiring and battery testing", "formal_label": "Electrical troubleshooting"},
                {"skill": "Site work", "confidence": 0.72, "evidence": "Field installations", "formal_label": "Field operations"},
            ],
            "invisible_translation": [
                {"informal": "Helps fix inverters",
                 "formal": ["Inverter servicing", "Battery diagnostics"],
                 "business_value": "Closer to a junior solar technician than a fresh trainee."},
            ],
            "summary": "Suraj is a near-ready solar technician with hands-on village-grid experience.",
            "work_readiness": 0.72,
        },
        "barriers": {"barriers": [
            {"code": "documents", "severity": "low", "note": "No trade certificate"},
        ], "supports_needed": ["Solar trade certification"]},
        "work_readiness": 0.72,
    },
    {
        "name": "Anjali Singh", "age": 18, "gender": "female", "district": "Sitapur",
        "languages": ["Hindi"],
        "raw_intake": "I help my uncle in his medical store. I know which medicines are which, basic billing, and I read prescriptions in Hindi. I want to become a healthcare assistant.",
        "skill_dna": {
            "detected": [
                {"skill": "Pharmacy assistance", "confidence": 0.78, "evidence": "Medical store helper", "formal_label": "Pharmacy assistant"},
                {"skill": "Basic billing", "confidence": 0.7, "evidence": "Counter billing", "formal_label": "POS basics"},
                {"skill": "Medical literacy", "confidence": 0.7, "evidence": "Reads prescriptions in Hindi", "formal_label": "Clinical communication"},
            ],
            "invisible_translation": [
                {"informal": "Reads prescriptions and explains them",
                 "formal": ["Patient communication", "Prescription handling"],
                 "business_value": "Already does junior pharmacy-counter work."},
            ],
            "summary": "Anjali has an unusual head-start for healthcare-aide work.",
            "work_readiness": 0.6,
        },
        "barriers": {"barriers": [
            {"code": "safety", "severity": "med", "note": "Family wants women-safe employer"},
        ], "supports_needed": ["Women-safe workplace", "Healthcare aide bridge"]},
        "work_readiness": 0.6,
    },

    # ============================== BENGALURU URBAN ==============================
    {
        "name": "Karthik Rao", "age": 22, "gender": "male", "district": "Bengaluru Urban",
        "languages": ["Kannada", "English"],
        "raw_intake": "I finished 12th. I am good with computers. I have helped friends with data entry tasks online for small money. I want a stable job in operations.",
        "skill_dna": {
            "detected": [
                {"skill": "Basic Excel", "confidence": 0.75, "evidence": "Online data entry tasks", "formal_label": "Spreadsheet basics"},
                {"skill": "Digital tools", "confidence": 0.78, "evidence": "Computer-comfortable", "formal_label": "Digital fluency"},
                {"skill": "English communication", "confidence": 0.65, "evidence": "Speaks English", "formal_label": "Professional communication"},
            ],
            "invisible_translation": [
                {"informal": "Online data entry tasks for friends",
                 "formal": ["Data annotation", "Workflow execution", "Remote micro-tasking"],
                 "business_value": "Already participated in remote digital work."},
            ],
            "summary": "Karthik is operations-ready with digital fluency and English exposure.",
            "work_readiness": 0.72,
        },
        "barriers": {"barriers": []},
        "work_readiness": 0.72,
    },
    {
        "name": "Meera Iyer", "age": 23, "gender": "female", "district": "Bengaluru Urban",
        "languages": ["English", "Tamil", "Kannada"],
        "raw_intake": "I freelance as a web designer from home. I have shipped 12 small business websites in the last year. I know HTML, CSS, basic JS, Figma. Working on a BCom on the side.",
        "skill_dna": {
            "detected": [
                {"skill": "Front-end design", "confidence": 0.88, "evidence": "12 sites shipped", "formal_label": "Web development"},
                {"skill": "Figma", "confidence": 0.8, "evidence": "Uses Figma", "formal_label": "Design tooling"},
                {"skill": "Client management", "confidence": 0.78, "evidence": "Multiple paying clients", "formal_label": "Account management"},
                {"skill": "English communication", "confidence": 0.85, "evidence": "Native fluency", "formal_label": "Professional communication"},
            ],
            "invisible_translation": [
                {"informal": "12 small business sites",
                 "formal": ["Portfolio of shipped work", "Client delivery cycle"],
                 "business_value": "Has a paid portfolio — most graduates don't."},
            ],
            "summary": "Meera is a portfolio-grade junior front-end / brand-ops candidate.",
            "work_readiness": 0.86,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.86,
    },
    {
        "name": "Vinay Kumar", "age": 21, "gender": "male", "district": "Bengaluru Urban",
        "languages": ["Kannada", "Tamil", "Hindi"],
        "raw_intake": "I am a food-delivery rider for 2 years. I know all of east Bengaluru. I can handle Hindi, Tamil and Kannada customers. I'd like a dispatch / hub role.",
        "skill_dna": {
            "detected": [
                {"skill": "Last-mile dispatch", "confidence": 0.9, "evidence": "2 years rider", "formal_label": "Logistics operations"},
                {"skill": "Multilingual communication", "confidence": 0.85, "evidence": "Three Indian languages", "formal_label": "Customer service multilingual"},
                {"skill": "Route knowledge", "confidence": 0.92, "evidence": "Knows east Bengaluru", "formal_label": "Local logistics"},
                {"skill": "App fluency", "confidence": 0.8, "evidence": "Daily delivery apps", "formal_label": "Digital tools"},
            ],
            "invisible_translation": [
                {"informal": "Multilingual rider",
                 "formal": ["Multilingual customer ops", "Hub coordination potential"],
                 "business_value": "Strong dispatch / hub-coordinator candidate."},
            ],
            "summary": "Vinay is one of the highest-leverage hub-coordinator candidates in the dataset.",
            "work_readiness": 0.78,
        },
        "barriers": {"barriers": [], "supports_needed": ["Excel basics"]},
        "work_readiness": 0.78,
    },
    {
        "name": "Lakshmi Nair", "age": 22, "gender": "female", "district": "Bengaluru Urban",
        "languages": ["English", "Malayalam", "Kannada"],
        "raw_intake": "Just finished BCA. I have done image annotation gigs for an AI company through Ajira. I want a full-time AI ops role.",
        "skill_dna": {
            "detected": [
                {"skill": "Data annotation", "confidence": 0.92, "evidence": "Paid annotation gigs", "formal_label": "AI data ops"},
                {"skill": "Quality review", "confidence": 0.78, "evidence": "QC on her own work", "formal_label": "Process QC"},
                {"skill": "English communication", "confidence": 0.86, "evidence": "BCA in English", "formal_label": "Professional communication"},
                {"skill": "Workflow tools", "confidence": 0.74, "evidence": "Annotation platforms", "formal_label": "Digital tooling"},
            ],
            "invisible_translation": [
                {"informal": "Paid Ajira gigs",
                 "formal": ["Production-grade annotation experience"],
                 "business_value": "Drop-in for AI data-ops teams."},
            ],
            "summary": "Lakshmi is the cleanest AI-data-ops match in this dataset.",
            "work_readiness": 0.84,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.84,
    },
    {
        "name": "Arjun Reddy", "age": 24, "gender": "male", "district": "Bengaluru Urban",
        "languages": ["Telugu", "English", "Hindi"],
        "raw_intake": "I run a tech-review YouTube channel with 5,200 subscribers. I edit my own videos, write scripts, and respond to comments. I need a steady salary alongside this.",
        "skill_dna": {
            "detected": [
                {"skill": "Video editing", "confidence": 0.9, "evidence": "Self-edits all videos", "formal_label": "Video production"},
                {"skill": "Script writing", "confidence": 0.82, "evidence": "Writes own scripts", "formal_label": "Copywriting"},
                {"skill": "Audience engagement", "confidence": 0.78, "evidence": "Replies to comments", "formal_label": "Community management"},
                {"skill": "English communication", "confidence": 0.84, "evidence": "Tech-review English", "formal_label": "Professional communication"},
            ],
            "invisible_translation": [
                {"informal": "5.2k subs YouTube channel",
                 "formal": ["Owned creative property", "Production pipeline ownership"],
                 "business_value": "Already runs a production pipeline solo."},
            ],
            "summary": "Arjun is a strong creative-ops or content-marketing hire.",
            "work_readiness": 0.8,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.8,
    },
    {
        "name": "Deepa Kumari", "age": 19, "gender": "female", "district": "Bengaluru Urban",
        "languages": ["Hindi", "Kannada", "Tamil", "English"],
        "raw_intake": "I interned at a customer support BPO last summer. Took 25-30 calls a day. I speak Hindi, Kannada, Tamil and basic English.",
        "skill_dna": {
            "detected": [
                {"skill": "Voice support", "confidence": 0.85, "evidence": "25-30 calls a day", "formal_label": "Customer service voice"},
                {"skill": "Multilingual communication", "confidence": 0.9, "evidence": "Four Indian languages", "formal_label": "Customer service multilingual"},
                {"skill": "Complaint handling", "confidence": 0.7, "evidence": "BPO intake", "formal_label": "CRM operations"},
                {"skill": "CRM basics", "confidence": 0.66, "evidence": "Used a ticket tool", "formal_label": "CRM tools"},
            ],
            "invisible_translation": [
                {"informal": "Three regional languages",
                 "formal": ["Pan-South-India multilingual ops"],
                 "business_value": "Drop-in BPO hire — coverage is the differentiator."},
            ],
            "summary": "Deepa is BPO-ready with rare multilingual coverage.",
            "work_readiness": 0.81,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.81,
    },
    {
        "name": "Ravi Shankar", "age": 20, "gender": "male", "district": "Bengaluru Urban",
        "languages": ["Kannada", "English"],
        "raw_intake": "I stream games on YouTube and I fix laptops as a side hobby for friends. About 12 laptops fixed in a year. I'm not in college.",
        "skill_dna": {
            "detected": [
                {"skill": "Laptop hardware repair", "confidence": 0.82, "evidence": "12 laptops repaired", "formal_label": "Hardware repair"},
                {"skill": "Streaming / OBS", "confidence": 0.74, "evidence": "Game streaming", "formal_label": "Live broadcast tools"},
                {"skill": "Digital tools", "confidence": 0.78, "evidence": "Daily PC tinkering", "formal_label": "Digital fluency"},
            ],
            "invisible_translation": [
                {"informal": "Streaming + repairs",
                 "formal": ["Hardware troubleshooting", "Broadcast-grade digital fluency"],
                 "business_value": "Close to a junior IT-support / hardware-ops hire."},
            ],
            "summary": "Ravi has surprisingly strong IT-support fundamentals from informal practice.",
            "work_readiness": 0.66,
        },
        "barriers": {"barriers": [
            {"code": "documents", "severity": "low", "note": "No formal IT certificate"},
        ], "supports_needed": ["IT support certification"]},
        "work_readiness": 0.66,
    },
    {
        "name": "Pooja Shetty", "age": 21, "gender": "female", "district": "Bengaluru Urban",
        "languages": ["English", "Kannada", "Hindi", "Konkani"],
        "raw_intake": "I worked as ground staff at Bangalore airport for 14 months until last year. I quit due to night shifts. I want a daytime customer-facing role.",
        "skill_dna": {
            "detected": [
                {"skill": "Customer-facing service", "confidence": 0.92, "evidence": "Airport ground staff", "formal_label": "Frontline customer service"},
                {"skill": "Multilingual communication", "confidence": 0.86, "evidence": "Four languages", "formal_label": "Customer service multilingual"},
                {"skill": "Crisis handling", "confidence": 0.78, "evidence": "Airport irregular operations", "formal_label": "De-escalation"},
                {"skill": "English communication", "confidence": 0.84, "evidence": "Airline-grade English", "formal_label": "Professional communication"},
            ],
            "invisible_translation": [
                {"informal": "Quit due to night shifts",
                 "formal": ["Boundary-aware workforce candidate"],
                 "business_value": "Strong daytime customer-experience hire."},
            ],
            "summary": "Pooja is one of the most polished customer-facing candidates in the dataset.",
            "work_readiness": 0.84,
        },
        "barriers": {"barriers": [
            {"code": "scheduling", "severity": "med", "note": "Daytime shifts only"},
        ], "supports_needed": ["Daytime role"]},
        "work_readiness": 0.84,
    },

    # ============================== MUMBAI SUBURBAN ==============================
    {
        "name": "Aaditya Joshi", "age": 22, "gender": "male", "district": "Mumbai Suburban",
        "languages": ["Marathi", "Hindi", "English"],
        "raw_intake": "I run a Mumbai food blog on Instagram, 14k followers. I edit reels, write captions, and pitch restaurants. Never did a 9-5 job.",
        "skill_dna": {
            "detected": [
                {"skill": "Short-form video editing", "confidence": 0.9, "evidence": "Daily reels", "formal_label": "Social media content"},
                {"skill": "Copywriting", "confidence": 0.82, "evidence": "Captions and pitches", "formal_label": "Copywriting"},
                {"skill": "Brand outreach", "confidence": 0.78, "evidence": "Pitches restaurants", "formal_label": "Business development"},
                {"skill": "Audience growth", "confidence": 0.78, "evidence": "14k followers", "formal_label": "Community management"},
            ],
            "invisible_translation": [
                {"informal": "Pitches restaurants",
                 "formal": ["Cold outreach", "Sponsorship sales"],
                 "business_value": "Already runs a one-person creative agency."},
            ],
            "summary": "Aaditya is a creative-ops or brand-content hire with a real audience.",
            "work_readiness": 0.78,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.78,
    },
    {
        "name": "Sana Sheikh", "age": 20, "gender": "female", "district": "Mumbai Suburban",
        "languages": ["Marathi", "Hindi", "Urdu"],
        "raw_intake": "I run a small WhatsApp tiffin service for office workers in Andheri East — 35 daily customers, mostly Marathi-speaking. I plan menus weekly.",
        "skill_dna": {
            "detected": [
                {"skill": "WhatsApp commerce", "confidence": 0.9, "evidence": "Tiffin service via WhatsApp", "formal_label": "Digital sales"},
                {"skill": "Menu planning", "confidence": 0.82, "evidence": "Weekly menu", "formal_label": "Catalogue ops"},
                {"skill": "Cash handling", "confidence": 0.78, "evidence": "35 daily customers", "formal_label": "Basic accounting"},
                {"skill": "Customer handling", "confidence": 0.86, "evidence": "Repeat customer base", "formal_label": "Retail customer service"},
            ],
            "invisible_translation": [
                {"informal": "35 daily tiffin customers",
                 "formal": ["D2C subscription business", "Recurring revenue ops"],
                 "business_value": "Runs a real subscription D2C — rare for this age."},
            ],
            "summary": "Sana is a hospitality / food-ops / D2C-ops candidate with proven retention.",
            "work_readiness": 0.72,
        },
        "barriers": {"barriers": [
            {"code": "safety", "severity": "low", "note": "Prefers women-friendly workplace"},
        ], "supports_needed": ["Women-safe workplace"]},
        "work_readiness": 0.72,
    },
    {
        "name": "Imran Qureshi", "age": 23, "gender": "male", "district": "Mumbai Suburban",
        "languages": ["Hindi", "Urdu", "Marathi", "English"],
        "raw_intake": "I drive a cab on Ola for 3 years, mainly south Mumbai. I want to switch to logistics ops or last-mile management — I'm tired of long hours on the road.",
        "skill_dna": {
            "detected": [
                {"skill": "Driving / logistics", "confidence": 0.9, "evidence": "3 years cab driving", "formal_label": "Driving ops"},
                {"skill": "Route knowledge", "confidence": 0.92, "evidence": "South Mumbai expert", "formal_label": "Local logistics"},
                {"skill": "Multilingual communication", "confidence": 0.84, "evidence": "Four languages", "formal_label": "Customer service multilingual"},
                {"skill": "App fluency", "confidence": 0.86, "evidence": "Daily Ola app", "formal_label": "Digital tools"},
            ],
            "invisible_translation": [
                {"informal": "South Mumbai routes",
                 "formal": ["Detailed urban geography"],
                 "business_value": "Strong dispatch / hub-coordinator candidate."},
            ],
            "summary": "Imran is one of the highest-fit hub-coordinator candidates in Mumbai.",
            "work_readiness": 0.74,
        },
        "barriers": {"barriers": [], "supports_needed": ["Excel basics"]},
        "work_readiness": 0.74,
    },
    {
        "name": "Tanvi Desai", "age": 19, "gender": "female", "district": "Mumbai Suburban",
        "languages": ["Gujarati", "Hindi", "English"],
        "raw_intake": "I'm a fashion design student in 2nd year. I make Instagram reels and lookbooks for two boutiques in Bandra and get paid per reel.",
        "skill_dna": {
            "detected": [
                {"skill": "Short-form video editing", "confidence": 0.86, "evidence": "Paid reels for boutiques", "formal_label": "Social media content"},
                {"skill": "Brand content", "confidence": 0.82, "evidence": "Lookbooks", "formal_label": "Visual communication"},
                {"skill": "Fashion / styling", "confidence": 0.78, "evidence": "Design student", "formal_label": "Stylist"},
                {"skill": "Client management", "confidence": 0.72, "evidence": "Two ongoing clients", "formal_label": "Account management"},
            ],
            "invisible_translation": [
                {"informal": "Paid per reel",
                 "formal": ["Freelance content delivery", "Per-deliverable pricing"],
                 "business_value": "Already monetises creative output."},
            ],
            "summary": "Tanvi is a creative-ops / brand-content hire with paid output.",
            "work_readiness": 0.7,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.7,
    },
    {
        "name": "Akshay Pawar", "age": 24, "gender": "male", "district": "Mumbai Suburban",
        "languages": ["Marathi", "Hindi"],
        "raw_intake": "I assist a senior electrician for 4 years across Goregaon. I have started to attend a solar-rooftop workshop on Sundays. I want to specialise in solar installation.",
        "skill_dna": {
            "detected": [
                {"skill": "Electrical wiring", "confidence": 0.9, "evidence": "4 years assistant electrician", "formal_label": "Electrician"},
                {"skill": "Solar panel basics", "confidence": 0.7, "evidence": "Sunday workshops", "formal_label": "Solar technician"},
                {"skill": "Site work", "confidence": 0.82, "evidence": "Field installations", "formal_label": "Field operations"},
            ],
            "invisible_translation": [
                {"informal": "Sunday workshops",
                 "formal": ["Continuous skill development"],
                 "business_value": "Self-funded learner — high follow-through."},
            ],
            "summary": "Akshay is a near-ready solar / EV technician with self-driven upskilling.",
            "work_readiness": 0.75,
        },
        "barriers": {"barriers": [], "supports_needed": ["Solar trade certification"]},
        "work_readiness": 0.75,
    },

    # ============================== PATNA ==============================
    {
        "name": "Manish Kumar", "age": 21, "gender": "male", "district": "Patna",
        "languages": ["Hindi", "Bhojpuri"],
        "raw_intake": "I run a small Xerox / printing shop near Boring Road. I handle ID lamination, photo printing, and form filling for government schemes. 50+ customers a day.",
        "skill_dna": {
            "detected": [
                {"skill": "Customer handling", "confidence": 0.9, "evidence": "50+ customers a day", "formal_label": "Retail customer service"},
                {"skill": "Form filling literacy", "confidence": 0.85, "evidence": "Helps with govt schemes", "formal_label": "Documentation"},
                {"skill": "Print / document workflow", "confidence": 0.82, "evidence": "Xerox + lamination", "formal_label": "Document services"},
                {"skill": "Cash handling", "confidence": 0.78, "evidence": "Daily counter", "formal_label": "Basic accounting"},
            ],
            "invisible_translation": [
                {"informal": "Helps with government scheme forms",
                 "formal": ["Scheme literacy", "Document compliance"],
                 "business_value": "Surprisingly strong for back-office or scheme-facilitation roles."},
            ],
            "summary": "Manish is a back-office / scheme-facilitation candidate with real customer load.",
            "work_readiness": 0.7,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.7,
    },
    {
        "name": "Reshma Khatun", "age": 18, "gender": "female", "district": "Patna",
        "languages": ["Hindi", "Urdu"],
        "raw_intake": "I am training to be a beautician at a small parlour in Kankarbagh. 8 months in. I would like a part-time role to support my training.",
        "skill_dna": {
            "detected": [
                {"skill": "Beauty services", "confidence": 0.7, "evidence": "8 months training", "formal_label": "Beauty / wellness"},
                {"skill": "Customer handling", "confidence": 0.66, "evidence": "Salon clientele", "formal_label": "Retail customer service"},
            ],
            "invisible_translation": [],
            "summary": "Reshma is early in her training; suited for support / part-time customer-facing roles.",
            "work_readiness": 0.5,
        },
        "barriers": {"barriers": [
            {"code": "safety", "severity": "med", "note": "Family wants women-safe employer"},
            {"code": "documents", "severity": "low", "note": "No formal qualification yet"},
        ], "supports_needed": ["Women-safe workplace", "Recognition of prior learning"]},
        "work_readiness": 0.5,
    },
    {
        "name": "Vikash Choudhary", "age": 20, "gender": "male", "district": "Patna",
        "languages": ["Hindi"],
        "raw_intake": "I drive an auto-rickshaw in Patna. I have done my 12th. I want to move into office work like dispatch or admin — I'm tired of the road.",
        "skill_dna": {
            "detected": [
                {"skill": "Driving / logistics", "confidence": 0.86, "evidence": "Auto-rickshaw driver", "formal_label": "Driving ops"},
                {"skill": "Route knowledge", "confidence": 0.86, "evidence": "Knows Patna", "formal_label": "Local logistics"},
                {"skill": "Customer handling", "confidence": 0.7, "evidence": "Daily passengers", "formal_label": "Retail customer service"},
            ],
            "invisible_translation": [
                {"informal": "Knows Patna",
                 "formal": ["Local logistics knowledge"],
                 "business_value": "Strong dispatch / coordinator candidate after a short bridge."},
            ],
            "summary": "Vikash is a dispatch / admin candidate after a short Excel + ops bridge.",
            "work_readiness": 0.6,
        },
        "barriers": {"barriers": [], "supports_needed": ["Excel basics", "Ops fundamentals"]},
        "work_readiness": 0.6,
    },
    {
        "name": "Sweta Singh", "age": 19, "gender": "female", "district": "Patna",
        "languages": ["Hindi", "English"],
        "raw_intake": "My brother runs a UPSC coaching class. I help him write English notes, schedule classes, and reply to enquiry calls. I'm in 2nd year B.A.",
        "skill_dna": {
            "detected": [
                {"skill": "English writing", "confidence": 0.84, "evidence": "Coaching notes", "formal_label": "Business writing"},
                {"skill": "Scheduling", "confidence": 0.78, "evidence": "Class scheduling", "formal_label": "Operations support"},
                {"skill": "Voice support", "confidence": 0.74, "evidence": "Enquiry calls", "formal_label": "Customer service voice"},
                {"skill": "Reliability", "confidence": 0.8, "evidence": "Regular cadence", "formal_label": "Punctuality"},
            ],
            "invisible_translation": [
                {"informal": "English notes",
                 "formal": ["Educational content authoring"],
                 "business_value": "Strong voice + writing combo for back-office."},
            ],
            "summary": "Sweta is back-office / customer-support ready and articulate in English.",
            "work_readiness": 0.74,
        },
        "barriers": {"barriers": [
            {"code": "mobility", "severity": "low", "note": "Family prefers near-home work"},
        ], "supports_needed": ["Local or hybrid role"]},
        "work_readiness": 0.74,
    },

    # ============================== HYDERABAD ==============================
    {
        "name": "Srikanth Reddy", "age": 22, "gender": "male", "district": "Hyderabad",
        "languages": ["Telugu", "English", "Hindi"],
        "raw_intake": "I assemble desktop PCs at a small computer shop in Ameerpet. 2 years experience. I do hardware troubleshooting and minor software installs.",
        "skill_dna": {
            "detected": [
                {"skill": "Hardware assembly", "confidence": 0.92, "evidence": "Daily PC builds", "formal_label": "Computer assembly"},
                {"skill": "Troubleshooting", "confidence": 0.84, "evidence": "Daily diagnostics", "formal_label": "IT support"},
                {"skill": "Software install", "confidence": 0.74, "evidence": "OS / driver setup", "formal_label": "IT operations"},
            ],
            "invisible_translation": [
                {"informal": "Daily PC builds",
                 "formal": ["Production-grade hardware ops"],
                 "business_value": "Drop-in for electronics manufacturing or IT-support."},
            ],
            "summary": "Srikanth is electronics-manufacturing / IT-support ready.",
            "work_readiness": 0.78,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.78,
    },
    {
        "name": "Ayesha Begum", "age": 20, "gender": "female", "district": "Hyderabad",
        "languages": ["Telugu", "Urdu", "Hindi", "English"],
        "raw_intake": "I worked at a small IT helpdesk for a software company for 9 months. I handled tickets in Hindi, Urdu, English, and Telugu. I want a remote-first role.",
        "skill_dna": {
            "detected": [
                {"skill": "IT helpdesk", "confidence": 0.84, "evidence": "9 months helpdesk", "formal_label": "IT support"},
                {"skill": "Multilingual communication", "confidence": 0.88, "evidence": "Four languages", "formal_label": "Customer service multilingual"},
                {"skill": "Ticket management", "confidence": 0.78, "evidence": "Ticket-driven workflow", "formal_label": "CRM operations"},
                {"skill": "English communication", "confidence": 0.78, "evidence": "Helpdesk role", "formal_label": "Professional communication"},
            ],
            "invisible_translation": [],
            "summary": "Ayesha is a remote-ready BPO / customer-support candidate.",
            "work_readiness": 0.8,
        },
        "barriers": {"barriers": [
            {"code": "safety", "severity": "low", "note": "Prefers remote / women-safe workplace"},
        ], "supports_needed": ["Remote-first / women-safe workplace"]},
        "work_readiness": 0.8,
    },
    {
        "name": "Dheeraj Naidu", "age": 21, "gender": "male", "district": "Hyderabad",
        "languages": ["Telugu", "English"],
        "raw_intake": "I finished a 2-year mechanical diploma. I did a 6-month internship at a pharma packaging plant. I want a stable factory / pharma role.",
        "skill_dna": {
            "detected": [
                {"skill": "Mechanical diploma", "confidence": 0.86, "evidence": "Formal diploma", "formal_label": "Mechanical fundamentals"},
                {"skill": "Pharma packaging", "confidence": 0.78, "evidence": "6-month internship", "formal_label": "Pharma operations"},
                {"skill": "Site work", "confidence": 0.74, "evidence": "Plant floor experience", "formal_label": "Field operations"},
            ],
            "invisible_translation": [],
            "summary": "Dheeraj is a strong fit for pharma / electronics-manufacturing entry roles.",
            "work_readiness": 0.78,
        },
        "barriers": {"barriers": [], "supports_needed": ["GMP / cold-chain certification"]},
        "work_readiness": 0.78,
    },

    # ============================== NAIROBI ==============================
    {
        "name": "Brian Otieno", "age": 22, "gender": "male", "district": "Nairobi",
        "languages": ["Swahili", "English"],
        "raw_intake": "I run an M-Pesa kiosk and a small mobile recharge shop in Kibera for 3 years. 200+ transactions a day. I keep all my records on a notebook and a phone.",
        "skill_dna": {
            "detected": [
                {"skill": "Mobile money operations", "confidence": 0.95, "evidence": "200+ M-Pesa txns daily", "formal_label": "Mobile money agent"},
                {"skill": "Cash handling", "confidence": 0.92, "evidence": "Daily reconciliation", "formal_label": "Basic accounting"},
                {"skill": "Customer handling", "confidence": 0.9, "evidence": "Daily customer load", "formal_label": "Retail customer service"},
                {"skill": "English communication", "confidence": 0.7, "evidence": "Bilingual operation", "formal_label": "Professional communication"},
            ],
            "invisible_translation": [
                {"informal": "Notebook + phone records",
                 "formal": ["Daily ledger", "Cash reconciliation"],
                 "business_value": "Bank-grade transaction discipline informally."},
            ],
            "summary": "Brian is a drop-in fit for mobile money ops / retail finance roles.",
            "work_readiness": 0.84,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.84,
    },
    {
        "name": "Wanjiru Kamau", "age": 20, "gender": "female", "district": "Nairobi",
        "languages": ["Swahili", "English"],
        "raw_intake": "I sell second-hand clothes online — mainly Instagram and WhatsApp. About 60 sales a month. I source from Gikomba market.",
        "skill_dna": {
            "detected": [
                {"skill": "WhatsApp / Instagram commerce", "confidence": 0.9, "evidence": "60 sales / month", "formal_label": "Digital sales"},
                {"skill": "Sourcing / procurement", "confidence": 0.78, "evidence": "Sources from Gikomba", "formal_label": "Procurement"},
                {"skill": "Product photography", "confidence": 0.74, "evidence": "Self-shot listings", "formal_label": "E-commerce content"},
                {"skill": "Customer handling", "confidence": 0.84, "evidence": "Repeat buyer base", "formal_label": "Retail customer service"},
            ],
            "invisible_translation": [
                {"informal": "60 sales a month",
                 "formal": ["Owned D2C channel"],
                 "business_value": "Owns and operates a real second-hand D2C channel."},
            ],
            "summary": "Wanjiru is e-commerce-ops ready with a real D2C channel.",
            "work_readiness": 0.74,
        },
        "barriers": {"barriers": [
            {"code": "safety", "severity": "low", "note": "Prefers women-safe workplace"},
        ], "supports_needed": ["Women-safe workplace"]},
        "work_readiness": 0.74,
    },
    {
        "name": "Daniel Mwangi", "age": 23, "gender": "male", "district": "Nairobi",
        "languages": ["Swahili", "English"],
        "raw_intake": "I completed an Ajira call-centre training, then worked 8 months at a Westlands BPO. I left because of a relocation. I want a remote BPO role.",
        "skill_dna": {
            "detected": [
                {"skill": "Voice support", "confidence": 0.86, "evidence": "8 months BPO", "formal_label": "Customer service voice"},
                {"skill": "English communication", "confidence": 0.88, "evidence": "Trained for BPO", "formal_label": "Professional communication"},
                {"skill": "CRM basics", "confidence": 0.74, "evidence": "Ticketing tool experience", "formal_label": "CRM tools"},
                {"skill": "Complaint handling", "confidence": 0.74, "evidence": "BPO frontline", "formal_label": "CRM operations"},
            ],
            "invisible_translation": [],
            "summary": "Daniel is a remote-ready BPO hire.",
            "work_readiness": 0.82,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.82,
    },

    # ============================== MOMBASA ==============================
    {
        "name": "Fatma Said", "age": 19, "gender": "female", "district": "Mombasa",
        "languages": ["Swahili", "English", "Arabic"],
        "raw_intake": "I help my family run a fish-trading stall at the Old Town docks. I handle vendor talk, weighing, and pricing for tourists in English and Arabic.",
        "skill_dna": {
            "detected": [
                {"skill": "Multilingual customer service", "confidence": 0.86, "evidence": "Three languages with tourists", "formal_label": "Customer service multilingual"},
                {"skill": "Cash handling", "confidence": 0.82, "evidence": "Daily stall sales", "formal_label": "Basic accounting"},
                {"skill": "Vendor coordination", "confidence": 0.78, "evidence": "Dock-side vendor talk", "formal_label": "Procurement"},
                {"skill": "Inventory awareness", "confidence": 0.72, "evidence": "Weighing / stock", "formal_label": "Inventory management"},
            ],
            "invisible_translation": [
                {"informal": "Tourist English + Arabic",
                 "formal": ["Hospitality-grade language coverage"],
                 "business_value": "Hospitality / tourism-front-desk fit."},
            ],
            "summary": "Fatma is a strong hospitality / front-desk hire with rare language coverage.",
            "work_readiness": 0.7,
        },
        "barriers": {"barriers": [
            {"code": "safety", "severity": "med", "note": "Prefers women-safe workplace"},
        ], "supports_needed": ["Women-safe workplace"]},
        "work_readiness": 0.7,
    },
    {
        "name": "Joseph Kioko", "age": 21, "gender": "male", "district": "Mombasa",
        "languages": ["Swahili", "English"],
        "raw_intake": "I learned welding from my uncle for 3 years. We do gates and small fabrications. I want a shipyard / port fabrication role.",
        "skill_dna": {
            "detected": [
                {"skill": "Welding", "confidence": 0.9, "evidence": "3 years informal welding", "formal_label": "Welder"},
                {"skill": "Fabrication", "confidence": 0.84, "evidence": "Gates / small fabrications", "formal_label": "Metal fabrication"},
                {"skill": "Site work", "confidence": 0.74, "evidence": "On-site jobs", "formal_label": "Field operations"},
            ],
            "invisible_translation": [],
            "summary": "Joseph is a hands-on welder ready for shipyard / port-fabrication roles after certification.",
            "work_readiness": 0.7,
        },
        "barriers": {"barriers": [
            {"code": "documents", "severity": "med", "note": "No TVET certificate"},
        ], "supports_needed": ["Welding TVET certification"]},
        "work_readiness": 0.7,
    },

    # ============================== KISUMU ==============================
    {
        "name": "Achieng Odhiambo", "age": 20, "gender": "female", "district": "Kisumu",
        "languages": ["Swahili", "English", "Luo"],
        "raw_intake": "I do data entry from a cybercafe near the lake. Forms and Excel. About 5 hours a day for two NGOs.",
        "skill_dna": {
            "detected": [
                {"skill": "Data entry", "confidence": 0.88, "evidence": "5h daily entry", "formal_label": "Data operations"},
                {"skill": "Spreadsheet basics", "confidence": 0.78, "evidence": "Daily Excel", "formal_label": "Spreadsheet basics"},
                {"skill": "English communication", "confidence": 0.74, "evidence": "NGO English forms", "formal_label": "Professional communication"},
                {"skill": "Reliability", "confidence": 0.84, "evidence": "Daily cadence", "formal_label": "Punctuality"},
            ],
            "invisible_translation": [
                {"informal": "Cybercafe data entry for NGOs",
                 "formal": ["Production-grade data ops"],
                 "business_value": "Drop-in for AI data ops / back-office work."},
            ],
            "summary": "Achieng is a back-office / data-ops candidate with daily production discipline.",
            "work_readiness": 0.75,
        },
        "barriers": {"barriers": [
            {"code": "internet", "severity": "med", "note": "Depends on cybercafe connectivity"},
        ], "supports_needed": ["Reliable internet access"]},
        "work_readiness": 0.75,
    },
    {
        "name": "Kevin Owino", "age": 22, "gender": "male", "district": "Kisumu",
        "languages": ["Swahili", "English", "Luo"],
        "raw_intake": "I repair boda-boda motorbikes at a small shop. 4 years. I also drive deliveries on weekends.",
        "skill_dna": {
            "detected": [
                {"skill": "Motorbike mechanics", "confidence": 0.95, "evidence": "4 years repair", "formal_label": "Two-wheeler technician"},
                {"skill": "Driving / logistics", "confidence": 0.78, "evidence": "Weekend deliveries", "formal_label": "Driving ops"},
                {"skill": "Customer handling", "confidence": 0.7, "evidence": "Daily shop interaction", "formal_label": "Retail customer service"},
            ],
            "invisible_translation": [
                {"informal": "Repair + delivery",
                 "formal": ["Vehicle ops + driving combo"],
                 "business_value": "Fleet / boda-boda operator candidate."},
            ],
            "summary": "Kevin is a strong fleet / boda-boda operator candidate.",
            "work_readiness": 0.74,
        },
        "barriers": {"barriers": [
            {"code": "documents", "severity": "low", "note": "No formal TVET certificate"},
        ], "supports_needed": ["TVET certification"]},
        "work_readiness": 0.74,
    },

    # ============================== MANCHESTER ==============================
    {
        "name": "Liam Wilson", "age": 18, "gender": "male", "district": "Manchester",
        "languages": ["English"],
        "raw_intake": "Just left college. I worked weekends in my family takeaway for 2 years — tills, orders, and customer service. Looking for a full-time apprenticeship.",
        "skill_dna": {
            "detected": [
                {"skill": "Till / POS handling", "confidence": 0.88, "evidence": "2 years takeaway tills", "formal_label": "Retail POS"},
                {"skill": "Customer handling", "confidence": 0.86, "evidence": "Daily customers", "formal_label": "Retail customer service"},
                {"skill": "Order management", "confidence": 0.78, "evidence": "Order taking", "formal_label": "Order ops"},
            ],
            "invisible_translation": [
                {"informal": "Family takeaway weekends",
                 "formal": ["Retail / hospitality experience"],
                 "business_value": "Apprenticeship-ready in retail or hospitality."},
            ],
            "summary": "Liam is apprenticeship-ready in retail or hospitality.",
            "work_readiness": 0.7,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.7,
    },
    {
        "name": "Aisha Khan", "age": 21, "gender": "female", "district": "Manchester",
        "languages": ["English", "Urdu", "Punjabi"],
        "raw_intake": "I worked at a high-street retail chain for 18 months as a customer-service assistant. I want to move into health and social care.",
        "skill_dna": {
            "detected": [
                {"skill": "Customer-facing service", "confidence": 0.9, "evidence": "18 months retail CS", "formal_label": "Frontline customer service"},
                {"skill": "Multilingual communication", "confidence": 0.84, "evidence": "Three languages", "formal_label": "Customer service multilingual"},
                {"skill": "Complaint handling", "confidence": 0.78, "evidence": "Retail floor experience", "formal_label": "CRM operations"},
            ],
            "invisible_translation": [
                {"informal": "Punjabi + Urdu + English",
                 "formal": ["Multicultural community engagement"],
                 "business_value": "High-fit for community-facing care roles."},
            ],
            "summary": "Aisha is a strong health & social care apprenticeship candidate.",
            "work_readiness": 0.8,
        },
        "barriers": {"barriers": [], "supports_needed": ["Care apprenticeship bridge"]},
        "work_readiness": 0.8,
    },
    {
        "name": "Ethan Brown", "age": 19, "gender": "male", "district": "Manchester",
        "languages": ["English"],
        "raw_intake": "I'm a Twitch streamer and I built my own gaming PC. I'm comfortable with networking basics and Windows troubleshooting. I want a tech apprenticeship.",
        "skill_dna": {
            "detected": [
                {"skill": "PC hardware", "confidence": 0.84, "evidence": "Self-built rig", "formal_label": "Hardware troubleshooting"},
                {"skill": "Networking basics", "confidence": 0.74, "evidence": "Home network experience", "formal_label": "IT fundamentals"},
                {"skill": "Streaming / OBS", "confidence": 0.78, "evidence": "Active Twitch streamer", "formal_label": "Live broadcast tools"},
                {"skill": "English communication", "confidence": 0.86, "evidence": "Native fluency", "formal_label": "Professional communication"},
            ],
            "invisible_translation": [
                {"informal": "Built own PC",
                 "formal": ["Hardware troubleshooting", "Self-directed learning"],
                 "business_value": "Tech-apprenticeship ready."},
            ],
            "summary": "Ethan is tech-apprenticeship ready with practical hardware experience.",
            "work_readiness": 0.78,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.78,
    },

    # ============================== BIRMINGHAM ==============================
    {
        "name": "Priya Sharma-Patel", "age": 20, "gender": "female", "district": "Birmingham",
        "languages": ["English", "Hindi", "Gujarati"],
        "raw_intake": "I volunteer at a care home twice a week — 10 months in. I help residents with meals, mobility, and conversation. I'm planning to do a care apprenticeship.",
        "skill_dna": {
            "detected": [
                {"skill": "Patient handling", "confidence": 0.88, "evidence": "10 months care volunteering", "formal_label": "Care work"},
                {"skill": "Empathy / conversation", "confidence": 0.86, "evidence": "Daily resident interaction", "formal_label": "Care interpersonal"},
                {"skill": "Multilingual communication", "confidence": 0.82, "evidence": "Three languages", "formal_label": "Customer service multilingual"},
                {"skill": "Reliability", "confidence": 0.86, "evidence": "Consistent volunteer cadence", "formal_label": "Punctuality"},
            ],
            "invisible_translation": [],
            "summary": "Priya is a high-fit care apprenticeship candidate with prior in-home experience.",
            "work_readiness": 0.82,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.82,
    },
    {
        "name": "Marcus Bennett", "age": 23, "gender": "male", "district": "Birmingham",
        "languages": ["English"],
        "raw_intake": "I worked 2 years in a Midlands warehouse — picking, packing, and goods-in. I have a forklift ticket. Looking to specialise in stock control or supervisor track.",
        "skill_dna": {
            "detected": [
                {"skill": "Warehouse operations", "confidence": 0.92, "evidence": "2 years pick/pack/goods-in", "formal_label": "Warehouse operative"},
                {"skill": "Forklift operation", "confidence": 0.88, "evidence": "Has forklift ticket", "formal_label": "Forklift operator"},
                {"skill": "Stock control", "confidence": 0.78, "evidence": "Daily goods-in", "formal_label": "Inventory management"},
                {"skill": "Reliability", "confidence": 0.86, "evidence": "2 years tenure", "formal_label": "Punctuality"},
            ],
            "invisible_translation": [],
            "summary": "Marcus is a near-supervisor warehouse hire with formal credentials.",
            "work_readiness": 0.86,
        },
        "barriers": {"barriers": [], "supports_needed": ["Supervisor / stock-control bridge"]},
        "work_readiness": 0.86,
    },

    # ============================== LEEDS ==============================
    {
        "name": "Sophie Taylor", "age": 22, "gender": "female", "district": "Leeds",
        "languages": ["English"],
        "raw_intake": "I'm a retail supervisor on a high street and I run a small Etsy candle business — about 40 orders a month. I do my own bookkeeping in Excel.",
        "skill_dna": {
            "detected": [
                {"skill": "Retail supervision", "confidence": 0.86, "evidence": "Supervisor role", "formal_label": "Retail management"},
                {"skill": "E-commerce operations", "confidence": 0.84, "evidence": "Etsy with 40 orders / month", "formal_label": "E-commerce"},
                {"skill": "Excel reporting", "confidence": 0.82, "evidence": "Self-bookkeeping", "formal_label": "Spreadsheet basics"},
                {"skill": "Inventory management", "confidence": 0.78, "evidence": "Etsy stock control", "formal_label": "Inventory ops"},
            ],
            "invisible_translation": [
                {"informal": "Runs a 40-order/month Etsy candle business",
                 "formal": ["End-to-end e-commerce ownership", "Catalogue ops", "Order fulfilment"],
                 "business_value": "Owns the entire D2C funnel — sourcing, listing, packing, shipping, customer support."},
                {"informal": "Does her own bookkeeping in Excel",
                 "formal": ["Reconciliation", "Spreadsheet reporting", "Cost tracking"],
                 "business_value": "Reconciliation discipline is exactly what financial back-office teams hire for."},
                {"informal": "Supervises a high-street retail team",
                 "formal": ["Frontline team management", "Shift planning", "Customer escalation handling"],
                 "business_value": "People-management at 22 is rare — most peers are still being managed."},
                {"informal": "Manages stock + listings on Etsy",
                 "formal": ["Inventory operations", "Catalogue maintenance", "Shipping logistics"],
                 "business_value": "Identical skill set retailers train juniors on for 6+ months."},
            ],
            "summary": "Sophie is a high-fit financial back-office / e-commerce ops candidate.",
            "work_readiness": 0.86,
        },
        "barriers": {"barriers": [], "supports_needed": []},
        "work_readiness": 0.86,
    },
    {
        "name": "Jamal Hussain", "age": 19, "gender": "male", "district": "Leeds",
        "languages": ["English", "Urdu"],
        "raw_intake": "I've been learning Python and JavaScript on YouTube for 14 months. I built two small web apps. Did not go to university. I want a tech apprenticeship.",
        "skill_dna": {
            "detected": [
                {"skill": "Python", "confidence": 0.78, "evidence": "Self-taught 14 months", "formal_label": "Programming basics"},
                {"skill": "JavaScript", "confidence": 0.74, "evidence": "Built small web apps", "formal_label": "Front-end basics"},
                {"skill": "Self-directed learning", "confidence": 0.92, "evidence": "14-month consistency", "formal_label": "Learning agility"},
                {"skill": "English communication", "confidence": 0.84, "evidence": "Native fluency", "formal_label": "Professional communication"},
            ],
            "invisible_translation": [
                {"informal": "Built two small web apps",
                 "formal": ["Portfolio of shipped work"],
                 "business_value": "Has shipped — most non-degree candidates haven't."},
            ],
            "summary": "Jamal is a strong non-degree tech apprenticeship candidate.",
            "work_readiness": 0.78,
        },
        "barriers": {"barriers": [
            {"code": "documents", "severity": "low", "note": "No university credential"},
        ], "supports_needed": ["Apprenticeship pathway"]},
        "work_readiness": 0.78,
    },
]


# ---- Route synthesis ------------------------------------------------------
#
# Routes are normally produced by the LLM-driven Route Optimizer when a youth
# runs the agent council. For demo coverage we synthesise plausible routes
# directly from each youth's region top-sectors and their detected skills.

SECTOR_ROUTE_TEMPLATES: dict[str, dict] = {
    # ----- India -----
    "E-commerce operations": {
        "title": "E-commerce Operations Assistant",
        "skills_signal": ["whatsapp", "customer", "product", "order", "sale", "digital", "commerce", "phone", "photo", "listing"],
        "must_skills": ["Basic Excel", "Inventory software", "Order tracking"],
        "income_min": 18000, "income_max": 28000,
        "automation_risk": "low-medium",
        "base_time": 35, "cost": 1500, "distance": 5,
        "why": "Live e-commerce demand absorbs candidates with digital-commerce signal.",
    },
    "Healthcare support": {
        "title": "Healthcare Aide",
        "skills_signal": ["care", "patient", "pharmacy", "first", "elderly", "empathy", "clinic"],
        "must_skills": ["Patient handling", "Hindi clinical communication", "Hygiene basics"],
        "income_min": 14000, "income_max": 22000,
        "automation_risk": "low",
        "base_time": 45, "cost": 1200, "distance": 6,
        "why": "Healthcare aides are in chronic short supply, especially women-safe roles.",
    },
    "Logistics": {
        "title": "Last-Mile Coordinator",
        "skills_signal": ["delivery", "route", "rider", "warehouse", "driver", "logistics", "dispatch"],
        "must_skills": ["Excel reporting", "Dispatch tools", "Route knowledge"],
        "income_min": 16000, "income_max": 24000,
        "automation_risk": "medium",
        "base_time": 25, "cost": 1500, "distance": 7,
        "why": "Last-mile dispatch grows fastest in mid-tier districts.",
    },
    "Solar technician": {
        "title": "Solar / EV Technician",
        "skills_signal": ["solar", "electric", "wiring", "battery", "repair", "mechanic", "ev"],
        "must_skills": ["Solar panel basics", "EV battery diagnostics", "Field safety"],
        "income_min": 15000, "income_max": 26000,
        "automation_risk": "low",
        "base_time": 50, "cost": 800, "distance": 8,
        "why": "Green-tech transitions create stable trade-skill demand.",
    },
    "Tailoring commerce": {
        "title": "Cottage Apparel Operator",
        "skills_signal": ["tailor", "stitch", "garment", "cloth", "fashion", "instagram", "reel"],
        "must_skills": ["Pattern making", "Catalogue ops", "Basic Excel"],
        "income_min": 9000, "income_max": 18000,
        "automation_risk": "low",
        "base_time": 21, "cost": 500, "distance": 3,
        "why": "Cottage-industry tailoring + digital commerce can absorb home-based talent.",
    },
    "Mobile repair": {
        "title": "Electronics Repair Technician",
        "skills_signal": ["mobile", "phone", "repair", "electronics", "fix", "hardware"],
        "must_skills": ["Diagnostic tooling", "Soldering", "Customer handling"],
        "income_min": 12000, "income_max": 22000,
        "automation_risk": "low",
        "base_time": 30, "cost": 800, "distance": 4,
        "why": "Repair micro-businesses absorb skilled techs at small premium.",
    },
    "Agri-logistics": {
        "title": "Agri-Logistics Coordinator",
        "skills_signal": ["agri", "farm", "produce", "vegetable", "supplier", "whatsapp"],
        "must_skills": ["Inventory tracking", "Vendor coordination", "Mobile data entry"],
        "income_min": 12000, "income_max": 19000,
        "automation_risk": "low-medium",
        "base_time": 30, "cost": 600, "distance": 8,
        "why": "Agri-trade markets in semi-urban districts have stable short-term work.",
    },
    "Digital ops": {
        "title": "Digital Operations Assistant",
        "skills_signal": ["digital", "computer", "online", "data", "annotation", "freelance", "english"],
        "must_skills": ["Excel reporting", "Workflow tools", "Email writing"],
        "income_min": 20000, "income_max": 35000,
        "automation_risk": "medium",
        "base_time": 28, "cost": 0, "distance": 5,
        "why": "Digital-ops hubs accept candidates with workflow tooling familiarity.",
    },
    "AI data ops": {
        "title": "AI Data Operations Associate",
        "skills_signal": ["data", "annotation", "tagging", "computer", "english", "qc"],
        "must_skills": ["Annotation QA", "English writing", "Workflow tools"],
        "income_min": 22000, "income_max": 38000,
        "automation_risk": "medium",
        "base_time": 21, "cost": 0, "distance": 6,
        "why": "AI data-labelling teams hire on demonstrated annotation discipline.",
    },
    "Customer support": {
        "title": "Customer Support Trainee",
        "skills_signal": ["customer", "support", "service", "english", "voice", "language", "communication", "multilingual"],
        "must_skills": ["English voice", "CRM basics", "Complaint handling"],
        "income_min": 18000, "income_max": 30000,
        "automation_risk": "medium",
        "base_time": 18, "cost": 0, "distance": 7,
        "why": "Multilingual voice agents are scarce — language coverage is a strong signal.",
    },
    "Healthcare": {
        "title": "Healthcare Operations Trainee",
        "skills_signal": ["care", "patient", "clinical", "health", "pharmacy", "elderly"],
        "must_skills": ["Patient handling", "Care planning basics", "Safeguarding"],
        "income_min": 17000, "income_max": 28000,
        "automation_risk": "low",
        "base_time": 60, "cost": 0, "distance": 6,
        "why": "Care apprenticeships convert at high placement rates.",
    },
    "Hospitality": {
        "title": "Hospitality Front-Desk Trainee",
        "skills_signal": ["customer", "english", "language", "service", "tourist", "multilingual"],
        "must_skills": ["Front-desk software", "Email tone", "Service basics"],
        "income_min": 14000, "income_max": 24000,
        "automation_risk": "low",
        "base_time": 25, "cost": 800, "distance": 6,
        "why": "Hospitality reopens demand absorbs service-ready candidates.",
    },
    "Retail": {
        "title": "Retail Operations Associate",
        "skills_signal": ["retail", "customer", "cash", "sale", "shop", "till", "pos"],
        "must_skills": ["POS basics", "Inventory tracking", "Customer handling"],
        "income_min": 12000, "income_max": 20000,
        "automation_risk": "medium",
        "base_time": 14, "cost": 600, "distance": 4,
        "why": "Local retail accepts non-degree candidates with shop-floor exposure.",
    },
    "Creative content": {
        "title": "Brand Content Operator",
        "skills_signal": ["video", "edit", "content", "instagram", "reel", "social", "creative", "youtube"],
        "must_skills": ["Short-form editing", "Brand voice", "Content calendar"],
        "income_min": 18000, "income_max": 32000,
        "automation_risk": "medium",
        "base_time": 21, "cost": 1000, "distance": 5,
        "why": "Boutique-brand content roles favour proven creators with output.",
    },
    "Last-mile delivery": {
        "title": "Quick Commerce Hub Coordinator",
        "skills_signal": ["delivery", "rider", "route", "logistics", "app"],
        "must_skills": ["Excel basics", "Dispatch tools", "Route knowledge"],
        "income_min": 17000, "income_max": 26000,
        "automation_risk": "medium",
        "base_time": 14, "cost": 500, "distance": 6,
        "why": "Quick-commerce hubs upskill riders into coordinator roles in weeks.",
    },
    "IT services": {
        "title": "IT Support Trainee",
        "skills_signal": ["computer", "hardware", "tech", "it", "network", "software"],
        "must_skills": ["IT support fundamentals", "Ticket workflow", "English communication"],
        "income_min": 18000, "income_max": 32000,
        "automation_risk": "medium",
        "base_time": 28, "cost": 0, "distance": 8,
        "why": "IT-services hubs hire on hardware exposure + English communication.",
    },
    "Pharma support": {
        "title": "Pharma Operations Associate",
        "skills_signal": ["pharma", "packaging", "factory", "diploma", "mechanical"],
        "must_skills": ["GMP basics", "Cold-chain handling", "Pharma packaging"],
        "income_min": 17000, "income_max": 28000,
        "automation_risk": "medium",
        "base_time": 30, "cost": 1200, "distance": 8,
        "why": "Pharma plants pay a stable premium for cleanroom-ready candidates.",
    },
    "Hardware assembly": {
        "title": "Electronics Assembly Operator",
        "skills_signal": ["hardware", "computer", "assembly", "electronics", "soldering"],
        "must_skills": ["Hardware assembly", "Quality checks", "Tooling"],
        "income_min": 15000, "income_max": 24000,
        "automation_risk": "medium",
        "base_time": 21, "cost": 0, "distance": 6,
        "why": "Hardware-assembly clusters absorb assembly-ready candidates fast.",
    },
    "Print/Xerox": {
        "title": "Document Services Associate",
        "skills_signal": ["print", "xerox", "form", "document", "shop"],
        "must_skills": ["Document workflows", "POS basics", "Customer handling"],
        "income_min": 9000, "income_max": 16000,
        "automation_risk": "high",
        "base_time": 14, "cost": 400, "distance": 3,
        "why": "Print/document micro-shops hire counter staff in semi-urban Patna.",
    },
    "Construction support": {
        "title": "Construction Site Coordinator",
        "skills_signal": ["construction", "site", "field", "supervisor", "labour"],
        "must_skills": ["Site safety", "Material logs", "Basic Excel"],
        "income_min": 16000, "income_max": 26000,
        "automation_risk": "low",
        "base_time": 35, "cost": 1000, "distance": 10,
        "why": "Construction-site coordinators are needed across mid-tier districts.",
    },
    "Auto repair": {
        "title": "Auto Service Technician",
        "skills_signal": ["auto", "repair", "mechanic", "wiring", "vehicle", "bike", "two-wheeler"],
        "must_skills": ["Diagnostics", "Workshop safety", "Customer handling"],
        "income_min": 14000, "income_max": 22000,
        "automation_risk": "low",
        "base_time": 30, "cost": 800, "distance": 5,
        "why": "Auto-service workshops hire on hands-on diagnostic experience.",
    },
    # ----- Kenya -----
    "Mobile money / M-Pesa ops": {
        "title": "Mobile Money Operations Associate",
        "skills_signal": ["mpesa", "m-pesa", "mobile", "money", "cash", "kiosk", "transaction"],
        "must_skills": ["KYC basics", "Reconciliation", "Customer handling"],
        "income_min": 28000, "income_max": 45000,
        "automation_risk": "low-medium",
        "base_time": 14, "cost": 0, "distance": 5,
        "why": "M-Pesa kiosks supply trained associates into back-office finance roles.",
    },
    "BPO / call centre": {
        "title": "Voice Support Agent",
        "skills_signal": ["call", "customer", "voice", "english", "support", "language", "bpo"],
        "must_skills": ["English voice", "CRM basics", "Complaint handling"],
        "income_min": 35000, "income_max": 60000,
        "automation_risk": "medium",
        "base_time": 14, "cost": 0, "distance": 8,
        "why": "Nairobi BPO clusters convert trained voice agents at high placement rates.",
    },
    "E-commerce": {
        "title": "E-commerce Operations Trainee",
        "skills_signal": ["whatsapp", "instagram", "online", "sale", "product", "customer"],
        "must_skills": ["Catalogue ops", "Order workflow", "Excel reporting"],
        "income_min": 25000, "income_max": 45000,
        "automation_risk": "low-medium",
        "base_time": 21, "cost": 1500, "distance": 6,
        "why": "Westlands e-commerce teams hire on demonstrated D2C output.",
    },
    "Boda-boda fleets": {
        "title": "Boda-Boda Fleet Coordinator",
        "skills_signal": ["motorbike", "boda", "rider", "fleet", "logistics"],
        "must_skills": ["Fleet logs", "Excel basics", "Route knowledge"],
        "income_min": 24000, "income_max": 38000,
        "automation_risk": "low",
        "base_time": 18, "cost": 0, "distance": 8,
        "why": "Boda-boda fleets graduate riders into coordinator roles routinely.",
    },
    "Port logistics": {
        "title": "Port Logistics Trainee",
        "skills_signal": ["port", "logistics", "shipping", "warehouse"],
        "must_skills": ["Port-ops basics", "Documentation", "Safety"],
        "income_min": 32000, "income_max": 55000,
        "automation_risk": "low",
        "base_time": 35, "cost": 0, "distance": 8,
        "why": "Mombasa port absorbs trainees with TVET-aligned credentials.",
    },
    "Welding / fabrication": {
        "title": "Welder / Fabricator",
        "skills_signal": ["weld", "fabric", "metal", "site", "trade"],
        "must_skills": ["Welding TVET cert", "Blueprint reading", "Safety"],
        "income_min": 28000, "income_max": 48000,
        "automation_risk": "low",
        "base_time": 35, "cost": 4000, "distance": 8,
        "why": "Coastal fabrication shops upskill welders into yard roles.",
    },
    "Fisheries trade": {
        "title": "Fisheries Trade Associate",
        "skills_signal": ["fish", "market", "trade", "vendor", "weighing"],
        "must_skills": ["Inventory basics", "Multilingual ops", "Cash handling"],
        "income_min": 20000, "income_max": 38000,
        "automation_risk": "low",
        "base_time": 21, "cost": 0, "distance": 4,
        "why": "Tourist-facing fisheries trade favours multilingual front-of-house candidates.",
    },
    "Agri-trade": {
        "title": "Agri-Trade Field Associate",
        "skills_signal": ["agri", "farm", "produce", "trade", "vendor"],
        "must_skills": ["Inventory tracking", "Vendor coordination", "Cash handling"],
        "income_min": 18000, "income_max": 32000,
        "automation_risk": "low",
        "base_time": 21, "cost": 0, "distance": 7,
        "why": "Lakeside agri-trade keeps stable cash-flow micro-jobs near the lake belt.",
    },
    "Cybercafe / data entry": {
        "title": "Remote Data-Ops Operator",
        "skills_signal": ["data", "entry", "excel", "online", "ngo"],
        "must_skills": ["Spreadsheet basics", "Quality review", "Reliable connectivity"],
        "income_min": 18000, "income_max": 30000,
        "automation_risk": "medium",
        "base_time": 14, "cost": 0, "distance": 5,
        "why": "NGO-facing data ops absorb cybercafe-trained operators.",
    },
    "Boda-boda repair": {
        "title": "Boda-Boda Mechanic",
        "skills_signal": ["motorbike", "boda", "repair", "mechanic"],
        "must_skills": ["Diagnostics", "Workshop safety", "TVET cert"],
        "income_min": 18000, "income_max": 30000,
        "automation_risk": "low",
        "base_time": 30, "cost": 1500, "distance": 4,
        "why": "Boda-boda workshops hire experienced mechanics at small wage premium.",
    },
    "Fish supply chain": {
        "title": "Fish Supply Coordinator",
        "skills_signal": ["fish", "supply", "market", "trade"],
        "must_skills": ["Cold-chain basics", "Inventory", "Cash handling"],
        "income_min": 20000, "income_max": 32000,
        "automation_risk": "low",
        "base_time": 21, "cost": 0, "distance": 6,
        "why": "Lake-belt supply chains run on co-ordinator-level talent.",
    },
    # ----- UK -----
    "Health & social care": {
        "title": "Health & Social Care Apprentice",
        "skills_signal": ["care", "patient", "elderly", "nhs", "social", "language", "empathy", "volunteer"],
        "must_skills": ["Patient handling", "Care planning", "Safeguarding"],
        "income_min": 1400, "income_max": 2200,
        "automation_risk": "low",
        "base_time": 90, "cost": 0, "distance": 6,
        "why": "NHS-aligned care apprenticeships convert into long-term tenure roles.",
    },
    "Tech apprenticeships": {
        "title": "Tech Apprentice",
        "skills_signal": ["tech", "computer", "code", "python", "javascript", "hardware", "digital", "self-taught"],
        "must_skills": ["IT fundamentals", "Spreadsheet basics", "Customer service"],
        "income_min": 1400, "income_max": 2400,
        "automation_risk": "medium",
        "base_time": 90, "cost": 0, "distance": 6,
        "why": "Greater Manchester tech apprenticeships favour non-degree self-taught candidates.",
    },
    "Logistics / warehousing": {
        "title": "Warehouse Operative",
        "skills_signal": ["warehouse", "forklift", "stock", "logistics", "pick"],
        "must_skills": ["Forklift", "Stock control", "Safety"],
        "income_min": 1500, "income_max": 2300,
        "automation_risk": "medium",
        "base_time": 21, "cost": 0, "distance": 6,
        "why": "Midlands warehousing accepts forklift-certified operators directly.",
    },
    "Construction trades": {
        "title": "Trades Apprentice",
        "skills_signal": ["construction", "trade", "site", "electric", "plumb"],
        "must_skills": ["Site safety", "Trade fundamentals"],
        "income_min": 1400, "income_max": 2200,
        "automation_risk": "low",
        "base_time": 90, "cost": 0, "distance": 8,
        "why": "Trades apprenticeships are evergreen demand in Birmingham.",
    },
    "Financial services back-office": {
        "title": "Financial Back-Office Trainee",
        "skills_signal": ["excel", "reporting", "finance", "spreadsheet", "english"],
        "must_skills": ["Excel reporting", "Reconciliation", "Customer email tone"],
        "income_min": 1700, "income_max": 2600,
        "automation_risk": "medium",
        "base_time": 28, "cost": 0, "distance": 7,
        "why": "Leeds financial back-office hubs hire on Excel + ops discipline, not degree.",
    },
    "Creative / e-commerce": {
        "title": "Creative E-commerce Operator",
        "skills_signal": ["etsy", "creative", "content", "social", "ecommerce", "video", "instagram"],
        "must_skills": ["Catalogue ops", "Brand content", "Shipping logistics"],
        "income_min": 1500, "income_max": 2400,
        "automation_risk": "low-medium",
        "base_time": 21, "cost": 0, "distance": 5,
        "why": "Leeds creative-ecommerce teams favour proven D2C operators.",
    },
}


# Map an Employer.industry string to a SECTOR_ROUTE_TEMPLATES key when they
# don't match exactly. Keeps the template list de-duplicated.
INDUSTRY_TO_TEMPLATE: dict[str, str] = {
    "E-commerce": "E-commerce operations",
    "Logistics": "Logistics",
    "Healthcare support": "Healthcare support",
    "Food / D2C": "Hospitality",
    "Solar / Green tech": "Solar technician",
    "Agri-logistics": "Agri-logistics",
    "Garment / D2C": "Tailoring commerce",
    "AI data operations": "AI data ops",
    "Last-mile delivery": "Last-mile delivery",
    "Customer support": "Customer support",
    "Creative / content": "Creative content",
    "Hospitality": "Hospitality",
    "Fashion / e-commerce": "Creative / e-commerce",
    "Retail": "Retail",
    "Print / digital services": "Print/Xerox",
    "Electronics manufacturing": "Hardware assembly",
    "Pharma support": "Pharma support",
    "Mobile money ops": "Mobile money / M-Pesa ops",
    "BPO / call centre": "BPO / call centre",
    "Port logistics": "Port logistics",
    "Welding / fabrication": "Welding / fabrication",
    "Agri-trade": "Agri-trade",
    "Health & social care": "Health & social care",
    "Tech apprenticeships": "Tech apprenticeships",
    "Logistics / warehousing": "Logistics / warehousing",
    "Financial services back-office": "Financial services back-office",
    "E-commerce / Kenya": "E-commerce",
}


def _generic_template(sector: str) -> dict:
    return {
        "title": f"{sector} Trainee",
        "skills_signal": [w.lower() for w in sector.replace("/", " ").split() if len(w) > 3],
        "must_skills": ["Core domain skill", "Documentation discipline", "Customer handling"],
        "income_min": 14000, "income_max": 24000,
        "automation_risk": "medium",
        "base_time": 30, "cost": 1000, "distance": 6,
        "why": f"Local demand exists in {sector.lower()}.",
    }


def _extract_skill_keywords(skill_dna: dict) -> set[str]:
    if not skill_dna:
        return set()
    out: set[str] = set()
    for s in (skill_dna.get("detected") or []):
        for k in ("skill", "formal_label"):
            v = s.get(k, "")
            for w in str(v).replace("/", " ").split():
                w = w.strip(".,/()-").lower()
                if len(w) > 2:
                    out.add(w)
    for tr in (skill_dna.get("invisible_translation") or []):
        for f in tr.get("formal", []) or []:
            for w in str(f).replace("/", " ").split():
                w = w.strip(".,/()-").lower()
                if len(w) > 2:
                    out.add(w)
    return out


def _bridge_steps_for(missing_skills: list[str]) -> list[str]:
    steps: list[str] = []
    for m in missing_skills[:3]:
        steps.append(f"Complete short module on {m.lower()}")
    steps.append("Build 2 proof-of-skill tasks for your portfolio")
    steps.append("Practise 1 employer-facing simulation")
    return steps


def synthesize_routes(skill_dna: dict, region_metrics: dict, work_readiness: float) -> list[dict]:
    sectors = (region_metrics or {}).get("top_sectors") or []
    if not sectors:
        return []
    youth_keywords = _extract_skill_keywords(skill_dna or {})

    out: list[dict] = []
    for sector in sectors[:3]:
        tpl = SECTOR_ROUTE_TEMPLATES.get(sector) or _generic_template(sector)

        signal = set(tpl.get("skills_signal", []))
        overlap = len(signal & youth_keywords)
        # Anchor base match around the youth's overall work_readiness, then
        # boost with sector-specific skill overlap so each route is distinct.
        base = max(0.35, min(0.85, float(work_readiness or 0.5)))
        skill_match = max(0.3, min(0.95, base * 0.5 + 0.1 * overlap + 0.25))

        missing = list(tpl.get("must_skills", []))[:3]
        # Heuristic: youth that already match strongly need fewer bridge skills.
        if skill_match >= 0.85 and missing:
            missing = missing[:1]
        elif skill_match >= 0.7:
            missing = missing[:2]

        time_extra = max(0, 5 - overlap) * 4
        time_to_income = int(tpl.get("base_time", 30)) + time_extra

        out.append({
            "title": tpl.get("title", sector),
            "sector": sector,
            "skill_match": round(skill_match, 2),
            "time_to_income_days": time_to_income,
            "expected_income_min": tpl.get("income_min", 12000),
            "expected_income_max": tpl.get("income_max", 22000),
            "cost": tpl.get("cost", 1000),
            "distance_km": tpl.get("distance", 6),
            "automation_risk": tpl.get("automation_risk", "medium"),
            "confidence": round(min(0.95, 0.6 + 0.05 * overlap), 2),
            "missing_skills": missing,
            "bridge_steps": _bridge_steps_for(missing),
            "why": tpl.get("why", f"Strong local demand in {sector.lower()}."),
        })
    return out


# ---- Idempotent seeder ----------------------------------------------------

async def seed():
    """Insert any seed rows that don't already exist.

    Idempotent: regions are keyed on (country, state, district); employers,
    training providers, and youth are keyed on `name`. Re-running this on a
    populated database adds new entries without duplicating existing ones.
    """
    async with SessionLocal() as db:
        # Regions
        region_by_district: dict[str, Region] = {}
        for r in REGIONS:
            existing = (
                await db.execute(
                    select(Region).where(
                        Region.country == r["country"],
                        Region.state == r["state"],
                        Region.district == r["district"],
                    )
                )
            ).scalar_one_or_none()
            if existing:
                region_by_district[r["district"]] = existing
                continue
            region = Region(**r)
            db.add(region)
            region_by_district[r["district"]] = region
        await db.flush()

        # Employers
        for e in EMPLOYERS:
            existing = (
                await db.execute(select(Employer).where(Employer.name == e["name"]))
            ).scalar_one_or_none()
            if existing:
                continue
            region = region_by_district.get(e["district"])
            if not region:
                continue
            db.add(Employer(
                name=e["name"], industry=e["industry"],
                region_id=region.id,
                trust_score=e["trust_score"], flexibility=e["flexibility"],
            ))

        # Training providers
        for t in TRAINING:
            existing = (
                await db.execute(select(TrainingProvider).where(TrainingProvider.name == t["name"]))
            ).scalar_one_or_none()
            if existing:
                continue
            region = region_by_district.get(t["district"])
            if not region:
                continue
            db.add(TrainingProvider(
                name=t["name"], region_id=region.id,
                skills_offered=t["skills_offered"], duration_days=t["duration_days"],
                cost=t["cost"], placement_rate=t["placement_rate"],
            ))

        # Youth
        for y in SAMPLE_YOUTH:
            existing = (
                await db.execute(select(Youth).where(Youth.name == y["name"]))
            ).scalar_one_or_none()
            if existing:
                continue
            region = region_by_district.get(y["district"])
            if not region:
                continue
            db.add(Youth(
                name=y["name"], age=y["age"], gender=y["gender"],
                region_id=region.id,
                languages=y["languages"], raw_intake=y["raw_intake"],
                skill_dna=y["skill_dna"], barriers=y["barriers"],
                routes=y.get("routes", []),
                work_readiness=y["work_readiness"],
            ))

        await db.commit()

        # ---- Refresh skill_dna + barriers for any seeded youth whose canonical
        # entry has changed since they were first inserted. Lets us iterate on
        # the seed (richer invisible-skill translations etc.) without wiping
        # the database. We never overwrite user-created youth — only those
        # whose name matches a SAMPLE_YOUTH entry.
        seeded_names = {y["name"]: y for y in SAMPLE_YOUTH}
        all_youth = (await db.execute(select(Youth))).scalars().all()
        refreshed = 0
        for y in all_youth:
            seed_entry = seeded_names.get(y.name)
            if not seed_entry:
                continue
            seed_skill_dna = seed_entry.get("skill_dna") or {}
            if y.skill_dna != seed_skill_dna:
                y.skill_dna = seed_skill_dna
                refreshed += 1
            seed_barriers = seed_entry.get("barriers") or {}
            if y.barriers != seed_barriers:
                y.barriers = seed_barriers
                refreshed += 1
            # Clear cached routes so the backfill below regenerates them with
            # the fresh skill_dna.
            y.routes = []
        if refreshed:
            await db.commit()

        # ---- Backfill: synthesise routes for any youth that have empty routes.
        # Routes are normally produced by the LLM Route Optimizer when a youth
        # runs the agent council. Without them, the EconomicGPS and
        # OpportunityBlocker components have nothing to render — so we
        # backfill plausible routes from the youth's region's top sectors.
        all_youth = (await db.execute(select(Youth))).scalars().all()
        backfilled = 0
        for y in all_youth:
            if y.routes:
                continue
            region = y.region if y.region_id else None
            if not region or not region.metrics:
                continue
            routes = synthesize_routes(y.skill_dna or {}, region.metrics, y.work_readiness or 0.5)
            if routes:
                y.routes = routes
                backfilled += 1
        if backfilled:
            await db.commit()

        # ---- Backfill: create one demo Role per Employer that has no roles.
        # Without this, every employer popup on the youth dashboard reads
        # "No live role posted" and the matching engine falls back to the
        # industry heuristic. Seeding one plausible role gives every employer
        # real matching-role detail (title, salary band, missing skills,
        # bridge days) for the demo.
        all_employers = (await db.execute(select(Employer))).scalars().all()
        roles_created = 0
        for e in all_employers:
            existing_role = (
                await db.execute(select(Role).where(Role.employer_id == e.id))
            ).scalar_one_or_none()
            if existing_role:
                continue
            template_key = INDUSTRY_TO_TEMPLATE.get(e.industry, e.industry)
            tpl = SECTOR_ROUTE_TEMPLATES.get(template_key) or _generic_template(e.industry)

            languages: list[str] = []
            flex = e.flexibility or {}
            if flex.get("non_english_ok"):
                languages.append("Local-language friendly")
            if e.region and e.region.country == "United Kingdom":
                languages.append("English")
            elif e.region and e.region.country == "Kenya":
                languages.extend(["Swahili", "English"])
            elif e.region and e.region.country == "India":
                languages.append("Hindi/English")
            languages = list(dict.fromkeys(languages))  # de-dup, keep order

            db.add(Role(
                employer_id=e.id,
                title=tpl.get("title", e.industry),
                raw_description=(
                    f"{e.name} is hiring for the role of {tpl.get('title', e.industry)}. "
                    f"{tpl.get('why', '')}"
                ),
                structured={
                    "clean_title": tpl.get("title", e.industry),
                    "summary": tpl.get("why"),
                    "capability_blocks": [
                        "Day-to-day operations",
                        "Customer / stakeholder handling",
                        "Documentation & reporting",
                    ],
                    "raw_filters": [],
                    "languages_likely_used": languages,
                },
                salary_min=int(tpl.get("income_min", 14000)),
                salary_max=int(tpl.get("income_max", 24000)),
                must_have_skills=list(tpl.get("must_skills", [])),
                trainable_skills=[
                    "Tooling familiarity",
                    "Local-language email tone",
                    "Reporting cadence",
                ],
                languages=languages,
                bias_warnings=[],
                pool_lift={},
            ))
            roles_created += 1
        if roles_created:
            await db.commit()
