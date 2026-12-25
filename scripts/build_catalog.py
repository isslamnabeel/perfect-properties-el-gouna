#!/usr/bin/env python3
"""Build src/data/catalog.json from the El Gouna listings audit.

Reads the audit file (not committed) and writes cleaned Perfect Properties units:
no Airbnb branding, host names, ratings, or town-access boilerplate.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUDIT_CANDIDATES = [
    Path("/home/ubuntu/.cursor/projects/agent-repos-perfect-properties-el-gouna/uploads/audit_c0cf.json"),
    ROOT / "uploads" / "audit.json",
    Path("/tmp/listings_compact.json"),
]

# Curated guest-facing copy. Specs, photos and amenities still come from the audit.
COPY: dict[str, dict[str, str]] = {
    "851120444397476547": {
        "name_en": "Downtown Cosy Studio",
        "name_ar": "استوديو وسط البلد",
        "best_en": "A couple who wants downtown on foot",
        "best_ar": "اتنين عايزين وسط البلد على رجليهم",
        "desc_en": "A renovated studio in the heart of Downtown, two minutes from cafés, shops and the Kafr lagoon beaches.",
        "desc_ar": "استوديو متجدد في قلب وسط البلد، دقيقتين من الكافيهات والمحلات وشواطئ لاجون الكفر.",
        "details_en": "This renovated Downtown studio puts El Gouna’s restaurants, supermarkets and lagoon beaches on your doorstep. Inside you have a fully equipped kitchen, a double bed, a sofa bed in the living area and a smart TV. The marinas are a short walk or tuk-tuk ride away.",
        "details_ar": "الاستوديو ده في وسط البلد، والمطاعم والسوبرماركت وشواطئ اللاجون على بعد خطوتين. جوّه مطبخ كامل وسرير مزدوج وكنبة سرير في الريسبشن وتلفزيون سمارت. المارينا مش بعيدة مشي أو توكتوك.",
    },
    "907145080647097083": {
        "name_en": "Scarab Club Pool-View Apartment",
        "name_ar": "شقة سكاراب كلوب على البيسين",
        "best_en": "A quiet stay with a pool balcony",
        "best_ar": "إقامة هادية ببلكونة على البيسين",
        "desc_en": "A one-bedroom apartment in Scarab Club with a balcony over the shared pool, ten minutes from Downtown and Abu Tig.",
        "desc_ar": "شقة أوضة واحدة في سكاراب كلوب ببلكونة على البيسين المشترك، عشر دقايق من وسط البلد وأبو تيج.",
        "details_en": "Set in Scarab Club, this one-bedroom apartment looks onto the large shared pool from both the living room and the balcony. The open-plan kitchen, queen bedroom and en-suite shower keep the stay simple, while Downtown and Abu Tig Marina are a short drive away.",
        "details_ar": "الشقة في سكاراب كلوب وبتطل على البيسين الكبير من الريسبشن والبلكونة. مطبخ مفتوح وأوضة بسرير كوين وحمام خاص. وسط البلد وأبو تيج مارينا قريبين بالعربية.",
    },
    "1123056914773928222": {
        "name_en": "South Marina Poolhouse Duplex",
        "name_ar": "دوبلكس ساوث مارينا على البيسين",
        "best_en": "A family walking distance from the marina",
        "best_ar": "عيلة قريبة مشي من المارينا",
        "desc_en": "A three-bedroom duplex in a quiet South Marina compound, with a garden terrace and a large shared pool.",
        "desc_ar": "دوبلكس ٣ أوض في كمبوند هادي في ساوث مارينا، بتراس جنينة وبيسين مشترك كبير.",
        "details_en": "This duplex sits in a small gated compound in South Marina, walking distance from Abu Tig Marina and Downtown. Three bedrooms, two and a half bathrooms, a fully equipped kitchen and a terrace over the garden and pool make it easy for a family or a group of friends.",
        "details_ar": "الدوبلكس في كمبوند صغير مقفول في ساوث مارينا، مشي لأبو تيج مارينا ووسط البلد. ٣ أوض وحمامين ونص ومطبخ كامل وتراس على الجنينة والبيسين، مناسب لعيلة أو مجموعة أصحاب.",
    },
    "1126756875059011115": {
        "name_en": "New Marina Stylish Apartment",
        "name_ar": "شقة أنيقة في المارينا الجديدة",
        "best_en": "A short stroll to the sea and Abu Tig",
        "best_ar": "مشوار قصير للبحر وأبو تيج",
        "desc_en": "A tastefully finished one-bedroom apartment in New Marina, steps from the sea and a short walk to Abu Tig Marina.",
        "desc_ar": "شقة أوضة واحدة متشطبة بذوق في المارينا الجديدة، خطوتين من البحر ومشي قصير لأبو تيج مارينا.",
        "details_en": "On the first floor in New Marina, this apartment has a large living room, a fully equipped kitchen and a separate bedroom with its own bathroom. A sofa bed in the living area can take extra guests. The beach and Abu Tig Marina are both close on foot.",
        "details_ar": "الشقة في الدور الأول في المارينا الجديدة، فيها ريسبشن كبير ومطبخ كامل وأوضة نوم بحمامها. كنبة سرير في الريسبشن تستحمل ضيوف زيادة. البحر وأبو تيج مارينا قريبين مشي.",
    },
    "1131669410180822516": {
        "name_en": "Abu Tig Beachfront Apartment",
        "name_ar": "شقة على البحر في أبو تيج",
        "best_en": "Friends who want the marina and the sea",
        "best_ar": "أصحاب عايزين المارينا والبحر",
        "desc_en": "A three-bedroom ground-floor apartment in a gated Abu Tig Marina pocket, steps from the open-sea beach.",
        "desc_ar": "شقة ٣ أوض في الدور الأرضي في جزء مقفول من أبو تيج مارينا، خطوتين من شاطئ البحر المفتوح.",
        "details_en": "This apartment sits in a gated part of Abu Tig Marina, just behind the beach. Three en-suite bedrooms, a guest toilet, a large living and dining area and a shaded courtyard make it a comfortable base for six. Restaurants, the supermarket and the sea are all within walking distance.",
        "details_ar": "الشقة في جزء مقفول من أبو تيج مارينا ورا الشاطئ. ٣ أوض كل واحدة بحمامها وحمام ضيوف وريسبشن وسفرة كبار وحوش مظلل. المطاعم والسوبرماركت والبحر كلهم مشي.",
    },
    "1259204305902135995": {
        "name_en": "Steigenberger Golf Lagoon Apartment",
        "name_ar": "شقة لاجون وجولف في شتايجنبرجر",
        "best_en": "A quiet sunset over the lagoon and golf",
        "best_ar": "غروب هادي على اللاجون والجولف",
        "desc_en": "A two-bedroom apartment on the Steigenberger island, with a balcony over the lagoon, golf course and mountains.",
        "desc_ar": "شقة أوضتين في جزيرة شتايجنبرجر، ببلكونة على اللاجون والجولف والجبل.",
        "details_en": "This two-bedroom, two-bathroom apartment sits in the quiet Steigenberger neighbourhood, a few minutes from Downtown and Abu Tig. The balcony looks across the lagoon, the golf course and the mountains. One bedroom has a king bed and en-suite; the second has two singles.",
        "details_ar": "الشقة أوضتين وحمامين في منطقة شتايجنبرجر الهادية، دقايق من وسط البلد وأبو تيج. البلكونة على اللاجون والجولف والجبل. أوضة فيها سرير كينج وحمام خاص، والتانية فيها سريرين سنجل.",
    },
    "1308695593182050031": {
        "name_en": "Downtown Lagoon-Front Apartment",
        "name_ar": "شقة على اللاجون جنب وسط البلد",
        "best_en": "A central stay with a huge lagoon balcony",
        "best_ar": "إقامة في النص ببلكونة كبيرة على اللاجون",
        "desc_en": "A renovated two-bedroom apartment with a wide balcony over the open-sea lagoon, five minutes’ walk from Downtown.",
        "desc_ar": "شقة أوضتين متجددة ببلكونة واسعة على لاجون البحر المفتوح، خمس دقايق مشي من وسط البلد.",
        "details_en": "This renovated two-bedroom home sits next to the lagoon, a short walk from Downtown and about fifteen minutes from Abu Tig Marina. The living room opens onto a large balcony with lagoon views, and sun loungers wait downstairs by the water.",
        "details_ar": "الشقة المتجددة جنب اللاجون، مشي قصير لوسط البلد وحوالي ربع ساعة لأبو تيج مارينا. الريسبشن بيفتح على بلكونة كبيرة بفيو لاجون، وتحت فيه شرايط شمس على المية.",
    },
    "1384741589741308187": {
        "name_en": "Kamaran Boho Garden Apartment",
        "name_ar": "شقة جنينة بوهو في كاماران",
        "best_en": "A couple who wants pool access from the terrace",
        "best_ar": "اتنين عايزين ينزلوا البيسين من التراس",
        "desc_en": "A brand-new one-bedroom apartment in Kamaran with a private terrace and garden that open onto the shared pool.",
        "desc_ar": "شقة أوضة واحدة جديدة في كاماران بتراس وجنينة خاصة بيفتحوا على البيسين المشترك.",
        "details_en": "This ground-floor Kamaran apartment has boho-chic finishes, an open-plan living room and kitchen, and a private terrace and garden with direct pool access. Sliders and Waterside are about a ten-minute walk away.",
        "details_ar": "الشقة في الدور الأرضي في كاماران بتشطيب بوهو، وريسبشن ومطبخ مفتوحين، وتراس وجنينة خاصة ونزول مباشر للبيسين. سلايدرز وووترسايد حوالي عشر دقايق مشي.",
    },
    "1414356874989117818": {
        "name_en": "New Marina Balcony Apartment",
        "name_ar": "شقة ببلكونة في المارينا الجديدة",
        "best_en": "Marina views a few steps from the beach",
        "best_ar": "فيو مارينا وخطوتين من الشاطئ",
        "desc_en": "A renovated one-bedroom apartment in New Marina with a wide balcony over the marina, behind Smokery Beach.",
        "desc_ar": "شقة أوضة واحدة متجددة في المارينا الجديدة ببلكونة واسعة على المارينا، ورا سموكري بيتش.",
        "details_en": "On the second floor in New Marina, this renovated apartment has a bright open-plan living area, a fully equipped kitchen and a king bedroom. The balcony looks over the marina, and Abu Tig’s restaurants are a short walk away.",
        "details_ar": "الشقة في الدور التاني في المارينا الجديدة، ريسبشن منوّر ومطبخ كامل وأوضة بسرير كينج. البلكونة على المارينا، ومطاعم أبو تيج مشي قصير.",
    },
    "1457066514007355061": {
        "name_en": "Sabina Lagoon Infinity Apartment",
        "name_ar": "شقة سابينا على البيسين الإنفينيتي",
        "best_en": "A calm lagoon stay close to Downtown",
        "best_ar": "إقامة هادية على اللاجون وقريبة من وسط البلد",
        "desc_en": "A sunlit one-bedroom apartment in Sabina with a terrace, private garden and a shared infinity pool over the lagoon.",
        "desc_ar": "شقة أوضة واحدة منوّرة في سابينا بتراس وجنينة خاصة وبيسين إنفينيتي مشترك على اللاجون.",
        "details_en": "This ground-floor Sabina apartment has a double bedroom, a rain-shower bathroom, a modern kitchen and a living room that opens to a terrace and garden. The shared infinity pool is about fifty metres away, and Downtown is a short tuk-tuk ride.",
        "details_ar": "الشقة في الدور الأرضي في سابينا، أوضة بسرير مزدوج وحمام بدش مطري ومطبخ حديث وريسبشن بيفتح على تراس وجنينة. البيسين الإنفينيتي المشترك على بعد حوالي خمسين متر، ووسط البلد توكتوك قصير.",
    },
    "1457066592812712358": {
        "name_en": "New Marina Three-Bedroom Apartment",
        "name_ar": "شقة ٣ أوض في المارينا الجديدة",
        "best_en": "A family or friends, each with their own bathroom",
        "best_ar": "عيلة أو أصحاب، كل أوضة بحمامها",
        "desc_en": "A three-bedroom apartment in New Marina, steps from the sea, with en-suite bathrooms and a balcony over the marina.",
        "desc_ar": "شقة ٣ أوض في المارينا الجديدة، خطوتين من البحر، كل أوضة بحمامها وبلكونة على المارينا.",
        "details_en": "This New Marina apartment is laid out for a family or a group: three bedrooms, each with its own bathroom, an open-plan kitchen and a living room that opens onto a balcony with marina sunsets.",
        "details_ar": "الشقة في المارينا الجديدة متقسمة لعيلة أو مجموعة: ٣ أوض كل واحدة بحمامها، ومطبخ مفتوح وريسبشن بيفتح على بلكونة بغروب المارينا.",
    },
    "1548391181191699958": {
        "name_en": "New Marina View Apartment",
        "name_ar": "شقة بفيو المارينا الجديدة",
        "best_en": "A covered terrace over the boats",
        "best_ar": "تراس مغطى على المراكب",
        "desc_en": "A bright two-bedroom apartment in New Marina with a covered terrace over the marina, walking distance from Mangroovy Beach.",
        "desc_ar": "شقة أوضتين منوّرة في المارينا الجديدة بتراس مغطى على المارينا، ومشي لشاطئ مانجروفي.",
        "details_en": "This 110 m² apartment overlooks New Marina. The living room opens onto a covered terrace, the main bedroom has a king bed and en-suite, and the second bedroom has two singles. The marina promenade and Mangroovy Beach are both an easy walk.",
        "details_ar": "الشقة حوالي ١١٠ متر وبتطل على المارينا الجديدة. الريسبشن بيفتح على تراس مغطى، والأوضة الرئيسية سرير كينج وحمام خاص، والتانية سريرين سنجل. ممشى المارينا وشاطئ مانجروفي مشي سهل.",
    },
    "1548391225434728723": {
        "name_en": "Ancient Sands Infinity Pool Apartment",
        "name_ar": "شقة أنشنت ساندز على البيسين الإنفينيتي",
        "best_en": "A couple who wants lake and garden views",
        "best_ar": "اتنين عايزين فيو بحيرة وجنينة",
        "desc_en": "A one-bedroom apartment in Ancient Sands with lake, garden and partial sea views, plus the building’s shared infinity pool.",
        "desc_ar": "شقة أوضة واحدة في أنشنت ساندز بفيو بحيرة وجنينة وجزء من البحر، ومعاها بيسين إنفينيتي مشترك.",
        "details_en": "This 60 m² apartment in Ancient Sands has a living room onto a balcony, a fully equipped kitchen, a king bedroom and a bathroom with a bathtub. Guests use the building’s shared infinity pool and can enjoy the quiet lake and garden views.",
        "details_ar": "الشقة حوالي ٦٠ متر في أنشنت ساندز، ريسبشن على بلكونة ومطبخ كامل وأوضة كينج وحمام ببانيو. الضيوف بيستخدموا البيسين الإنفينيتي المشترك ويستمتعوا بفيو البحيرة والجنينة.",
    },
    "1558535451535919394": {
        "name_en": "Italian Compound Lagoon Apartment",
        "name_ar": "شقة لاجون في الكمبوند الإيطالي",
        "best_en": "Private lagoon loungers between Downtown and the marina",
        "best_ar": "شازلونج خاص على اللاجون بين وسط البلد والمارينا",
        "desc_en": "A two-bedroom lagoon-front apartment in the Italian Compound, with private sun loungers on the open-sea lagoon.",
        "desc_ar": "شقة أوضتين على اللاجون في الكمبوند الإيطالي، ومعاها شازلونج خاص على لاجون البحر المفتوح.",
        "details_en": "The Italian Compound sits between Downtown and Abu Tig Marina, both about a ten-minute walk away. This two-bedroom apartment has terraces on both sides and access to the open-sea lagoon with two private loungers and an umbrella.",
        "details_ar": "الكمبوند الإيطالي بين وسط البلد وأبو تيج مارينا، والاتنين حوالي عشر دقايق مشي. الشقة أوضتين وليها تراسين، ونزول للاچون مع شازلونجين وشمسية خاصين.",
    },
    "1558535486228429715": {
        "name_en": "Kamaran Two-Bedroom Pool Apartment",
        "name_ar": "شقة أوضتين على بيسين كاماران",
        "best_en": "Remote work with a pool-view balcony",
        "best_ar": "شغل عن بعد وبلكونة على البيسين",
        "desc_en": "A new two-bedroom apartment in Kamaran with a wide balcony over the pools and mountains, ten minutes from Sliders.",
        "desc_ar": "شقة أوضتين جديدة في كاماران ببلكونة واسعة على البيسين والجبل، عشر دقايق من سلايدرز.",
        "details_en": "This first-floor Kamaran apartment has two en-suite bedrooms, a fully equipped kitchen, a dining table for four and a living room that opens onto a large pool-view balcony. A desk is set up for remote work, and the neighbourhood has playgrounds and walking paths.",
        "details_ar": "الشقة في الدور الأول في كاماران، أوضتين كل واحدة بحمامها ومطبخ كامل وسفرة لأربعة وريسبشن بيفتح على بلكونة كبيرة على البيسين. فيه مكتب للشغل، والمنطقة فيها ملاعب ومشايات.",
    },
    "1568276839865165923": {
        "name_en": "Scarab Club One-Bedroom Apartment",
        "name_ar": "شقة أوضة واحدة في سكاراب كلوب",
        "best_en": "A balcony over the shared pool",
        "best_ar": "بلكونة على البيسين المشترك",
        "desc_en": "A one-bedroom Scarab Club apartment with an open-plan kitchen and a balcony looking onto the large shared pool.",
        "desc_ar": "شقة أوضة واحدة في سكاراب كلوب بمطبخ مفتوح وبلكونة على البيسين المشترك الكبير.",
        "details_en": "This Scarab Club apartment has a spacious living room, an open-plan kitchen and a balcony over the shared pool. The queen bedroom has an en-suite walk-in shower, and a guest toilet sits off the corridor.",
        "details_ar": "الشقة في سكاراب كلوب فيها ريسبشن واسع ومطبخ مفتوح وبلكونة على البيسين. أوضة النوم سرير كوين وحمام بدش واسع، وفيه حمام ضيوف في الممر.",
    },
    "1573760128154118089": {
        "name_en": "Scarab Club Two-Bedroom Retreat",
        "name_ar": "شقة أوضتين في سكاراب كلوب",
        "best_en": "A sunny two-bedroom stay in Scarab Club",
        "best_ar": "إقامة مشمسة أوضتين في سكاراب كلوب",
        "desc_en": "A sunny two-bedroom apartment in Scarab Club, a quiet pocket of El Gouna close to Downtown and Abu Tig Marina.",
        "desc_ar": "شقة أوضتين مشمسة في سكاراب كلوب، منطقة هادية قريبة من وسط البلد وأبو تيج مارينا.",
        "details_en": "This two-bedroom, two-and-a-half-bathroom apartment sits in Scarab Club. It sleeps four and keeps you close to Downtown restaurants and Abu Tig Marina while remaining in a quieter residential compound.",
        "details_ar": "الشقة أوضتين وحمامين ونص في سكاراب كلوب. بتنام أربعة، وقريبة من مطاعم وسط البلد وأبو تيج مارينا وفي نفس الوقت في كمبوند أهدى.",
    },
    "1594016903189879363": {
        "name_en": "South Marina Terrace Apartment",
        "name_ar": "شقة بتراسات في ساوث مارينا",
        "best_en": "Two terraces, a bathtub and the compound pool",
        "best_ar": "تراسين وبانيو وبيسين الكمبوند",
        "desc_en": "A central two-bedroom apartment in South Marina with two terraces, a bathtub and access to the large shared pool.",
        "desc_ar": "شقة أوضتين في نص ساوث مارينا بتراسين وبانيو ودخول للبيسين المشترك الكبير.",
        "details_en": "South Marina puts you within walking distance of Abu Tig and Downtown. This two-bedroom apartment has an open-plan kitchen, a living room onto a dining terrace, a second terrace, a large bathtub and access to the compound pool.",
        "details_ar": "ساوث مارينا مشي لأبو تيج ووسط البلد. الشقة أوضتين ومطبخ مفتوح وريسبشن على تراس سفرة وتراس تاني وبانيو كبير ودخول لبيسين الكمبوند.",
    },
    "1613193993875726444": {
        "name_en": "Kamaran Pool-View Duplex",
        "name_ar": "دوبلكس كاماران بفيو البيسين",
        "best_en": "A duplex with pool views in Kamaran",
        "best_ar": "دوبلكس بفيو البيسين في كاماران",
        "desc_en": "A one-bedroom duplex in Kamaran with extra beds, two bathrooms and views over the shared pool.",
        "desc_ar": "دوبلكس أوضة واحدة في كاماران بأسرة زيادة وحمامين وفيو على البيسين المشترك.",
        "details_en": "This Kamaran duplex sleeps three across one bedroom and extra beds, with two bathrooms and views toward the pool. It sits in the newer Kamaran neighbourhood, close to walking paths, picnic spots and the shared pools.",
        "details_ar": "الدوبلكس في كاماران بينام تلاتة في أوضة وأسرة زيادة، وحمامين وفيو ناحية البيسين. المنطقة جديدة وفيها مشايات وأماكن picnic والبيسينات المشتركة.",
    },
    "1613194041881269842": {
        "name_en": "South Marina Pool Townhouse",
        "name_ar": "تاون هاوس ساوث مارينا على البيسين",
        "best_en": "A renovated townhouse with a pool-view balcony",
        "best_ar": "تاون هاوس متجدد ببلكونة على البيسين",
        "desc_en": "A renovated three-bedroom townhouse in South Marina, with an open-plan ground floor and a first-floor balcony over the pool.",
        "desc_ar": "تاون هاوس ٣ أوض متجدد في ساوث مارينا، دور أرضي مفتوح وبلكونة في الأول على البيسين.",
        "details_en": "This two-level townhouse has an open-plan kitchen, dining area and lounge downstairs, plus an en-suite queen bedroom. Upstairs are two more queen bedrooms, a renovated bathroom and a balcony with a pool view.",
        "details_ar": "التاون هاوس دورين: تحت مطبخ وسفرة وريسبشن مفتوحين وأوضة كوين بحمامها. فوق أوضتين كوين وحمام متجدد وبلكونة بفيو البيسين.",
    },
    "1617936889793485248": {
        "name_en": "Tawila Lagoon Pool Apartment",
        "name_ar": "شقة تاويلا على اللاجون والبيسين",
        "best_en": "Lagoon views five minutes from Downtown",
        "best_ar": "فيو لاجون وخمس دقايق من وسط البلد",
        "desc_en": "A two-bedroom apartment in Tawila with lagoon views and access to the compound’s shared pool.",
        "desc_ar": "شقة أوضتين في تاويلا بفيو لاجون ودخول لبيسين الكمبوند المشترك.",
        "details_en": "This first-floor Tawila apartment opens into a bright living space with a fully equipped kitchen and a guest toilet. Both bedrooms have queen beds and en-suite bathrooms. Downtown, Abu Tig Marina and the supermarket are a few minutes away.",
        "details_ar": "الشقة في الدور الأول في تاويلا، ريسبشن منوّر ومطبخ كامل وحمام ضيوف. الأوضتين سرير كوين وحمام خاص. وسط البلد وأبو تيج مارينا والسوبرماركت دقايق.",
    },
    "1622333969576595557": {
        "name_en": "White Villas Beach and Pool Villa",
        "name_ar": "فيلا وايت فيلاز بشاطئ وبيسين",
        "best_en": "A large group with a private beach and pool",
        "best_ar": "مجموعة كبيرة بشاطئ وبيسين خاص",
        "desc_en": "A four-bedroom villa in White Villas with a private beach and a private pool, sleeping up to nine guests.",
        "desc_ar": "فيلا ٤ أوض في وايت فيلاز بشاطئ خاص وبيسين خاص، بتنام لحد ٩ أفراد.",
        "details_en": "This White Villas home is set up for a larger group: four bedrooms, six beds and four and a half bathrooms, with a private beach and a private pool. It is one of the quieter lagoon addresses in El Gouna, with space to swim, lounge and eat outdoors.",
        "details_ar": "الفيلا في وايت فيلاز لمجموعة أكبر: ٤ أوض و٦ سراير و٤ حمامات ونص، وفيها شاطئ خاص وبيسين خاص. عنوان هادي على اللاجون، وفيه مساحة للعوم والقعدة والأكل برّه.",
    },
    "1623185810491112647": {
        "name_en": "White Villas Heated Pool Villa",
        "name_ar": "فيلا وايت فيلاز ببيسين مدفّى",
        "best_en": "A private heated pool and lagoon beach",
        "best_ar": "بيسين مدفّى خاص وشاطئ لاجون",
        "desc_en": "A three-bedroom villa in White Villas with a private heated pool, BBQ, lounge terraces and a sandy lagoon beach.",
        "desc_ar": "فيلا ٣ أوض في وايت فيلاز ببيسين مدفّى خاص وشوّاية وتراسات قعدة وشاطئ رملي على اللاجون.",
        "details_en": "This White Villas villa has three bedrooms and three bathrooms. Outside you have a heated pool, a built-in BBQ, several lounge areas and your own sandy beach on the open lagoon.",
        "details_ar": "الفيلا ٣ أوض و٣ حمامات. برّه بيسين مدفّى وشوّاية ومناطق قعدة وشاطئ رملي خاص على اللاجون المفتوح.",
    },
    "1624668364297262151": {
        "name_en": "Mangroovy M7 Beach Apartment",
        "name_ar": "شقة مانجروفي إم ٧ على الشاطئ",
        "best_en": "A couple steps from the Mangroovy beach",
        "best_ar": "اتنين خطوتين من شاطئ مانجروفي",
        "desc_en": "A bright one-bedroom apartment in Mangroovy M7, a few steps from the beach and the community pools.",
        "desc_ar": "شقة أوضة واحدة منوّرة في مانجروفي إم ٧، خطوتين من الشاطئ وبيسينات الكمبوند.",
        "details_en": "On the second floor of Mangroovy M7, this one-bedroom apartment has an open-plan kitchen, a living and dining area, a full bathroom and a queen bedroom. The beach is a few steps away, and the community has pools, cafés and a supermarket.",
        "details_ar": "الشقة في الدور التاني في مانجروفي إم ٧، مطبخ مفتوح وريسبشن وسفرة وحمام كامل وأوضة كوين. الشاطئ خطوتين، والكمبوند فيه بيسينات وكافيهات وسوبرماركت.",
    },
    "1627404043559687994": {
        "name_en": "Cyan Lagoon-Front Townhouse",
        "name_ar": "تاون هاوس سايان على اللاجون",
        "best_en": "A corner townhouse with a large garden",
        "best_ar": "تاون هاوس ناصية بجنينة كبيرة",
        "desc_en": "A large corner townhouse in Cyan with three bedrooms, a private garden and the compound pool just in front.",
        "desc_ar": "تاون هاوس ناصية كبير في سايان بثلاث أوض وجنينة خاصة والبيسين قدام الجنينة.",
        "details_en": "This lagoon-front townhouse in Cyan has three bedrooms, two and a half bathrooms and a very large private garden. The compound pool sits just beyond the garden, and the marina is a short drive away.",
        "details_ar": "التاون هاوس على اللاجون في سايان، ٣ أوض وحمامين ونص وجنينة خاصة كبيرة. بيسين الكمبوند قدام الجنينة، والمارينا مشوار قصير بالعربية.",
    },
    "1628886960256785243": {
        "name_en": "The Nines Golf Villa",
        "name_ar": "فيلا الجولف في ذا ناينز",
        "best_en": "A one-storey villa with golf views",
        "best_ar": "فيلا دور واحد بفيو الجولف",
        "desc_en": "A designer three-bedroom villa in The Nines with a heated pool and a garden looking over the golf course.",
        "desc_ar": "فيلا ٣ أوض بتصميم هادي في ذا ناينز، ببيسين مدفّى وجنينة على الجولف.",
        "details_en": "This one-storey villa in The Nines has three en-suite bedrooms and a guest toilet. Outside, a heated pool and a large garden look over the golf course.",
        "details_ar": "الفيلا دور واحد في ذا ناينز، ٣ أوض كل واحدة بحمامها وحمام ضيوف. برّه بيسين مدفّى وجنينة كبيرة على الجولف.",
    },
    "1646348981465695662": {
        "name_en": "Sabina Plunge Pool Townhouse",
        "name_ar": "تاون هاوس سابينا ببلاّنج بول",
        "best_en": "A private plunge pool and lagoon sunsets",
        "best_ar": "بلاّنج بول خاص وغروب على اللاجون",
        "desc_en": "A corner three-bedroom townhouse in Sabina with a private plunge pool, lagoon and mountain views, and sunset light.",
        "desc_ar": "تاون هاوس ناصية ٣ أوض في سابينا ببلاّنج بول خاص وفيو لاجون وجبل وغروب.",
        "details_en": "This Sabina townhouse has three bedrooms and two and a half bathrooms. The garden is the highlight: a pergola, several sitting areas, a BBQ, an outdoor kitchenette and a private plunge pool facing the lagoon and mountains.",
        "details_ar": "التاون هاوس في سابينا ٣ أوض وحمامين ونص. الجنينة هي النجمة: برجولا وقعدات وشوّاية ومطبخ برّه وبلاّنج بول خاص على اللاجون والجبل.",
    },
    "1649164430731803580": {
        "name_en": "New Marina Two-Bedroom Terrace",
        "name_ar": "شقة أوضتين بتراس في المارينا الجديدة",
        "best_en": "Marina views five minutes from Abu Tig",
        "best_ar": "فيو مارينا وخمس دقايق من أبو تيج",
        "desc_en": "A bright two-bedroom apartment in New Marina with a generous terrace over the marina, a short walk from Abu Tig and the beach.",
        "desc_ar": "شقة أوضتين منوّرة في المارينا الجديدة بتراس واسع على المارينا، ومشي قصير لأبو تيج والشاطئ.",
        "details_en": "On the second floor in New Marina, this two-bedroom apartment has a large kitchen, a bright living room and a terrace with marina views. The master bedroom has a queen bed and en-suite; the second bedroom has two singles.",
        "details_ar": "الشقة في الدور التاني في المارينا الجديدة، مطبخ كبير وريسبشن منوّر وتراس بفيو المارينا. الأوضة الرئيسية كوين وحمام خاص، والتانية سريرين سنجل.",
    },
    "1660032897529953634": {
        "name_en": "Shedwan Heated Pool Villa",
        "name_ar": "فيلا شدوان ببيسين مدفّى",
        "best_en": "A private lagoon-view pool for a family",
        "best_ar": "بيسين خاص بفيو لاجون لعيلة",
        "desc_en": "A four-bedroom villa in Shedwan with a private heated pool overlooking the lagoon and a nanny’s room.",
        "desc_ar": "فيلا ٤ أوض في شدوان ببيسين مدفّى خاص على اللاجون وأوضة للمربية.",
        "details_en": "This Shedwan villa has four bedrooms, three and a half bathrooms and a nanny’s room. The private heated pool looks over the lagoon, and the house is set up for a quiet family stay.",
        "details_ar": "الفيلا في شدوان ٤ أوض و٣ حمامات ونص وأوضة للمربية. البيسين المدفّى الخاص على اللاجون، والبيت معمول لإقامة عائلية هادية.",
    },
    "1670949255739075321": {
        "name_en": "New Marina Seafront Apartment",
        "name_ar": "شقة على البحر في المارينا الجديدة",
        "best_en": "Panoramic Red Sea views from the roof",
        "best_ar": "فيو بانوراما للبحر الأحمر من السطح",
        "desc_en": "A two-bedroom seafront apartment in New Marina with a balcony and a private roof terrace over the Red Sea.",
        "desc_ar": "شقة أوضتين على البحر في المارينا الجديدة ببلكونة وسطح خاص على البحر الأحمر.",
        "details_en": "This third-floor apartment has no lift, and the climb is rewarded with panoramic sea views from the balcony and the private roof terrace. Smokery Beach and Abu Tig Marina are both close on foot. Inside: two bedrooms, two bathrooms, a kitchen and a bright living area.",
        "details_ar": "الشقة في الدور التالت من غير أسانسير، والفيو من البلكونة والسطح الخاص يستاهل. سموكري بيتش وأبو تيج مارينا قريبين مشي. جوّه أوضتين وحمامين ومطبخ وريسبشن منوّر.",
    },
    "1688980542482730945": {
        "name_en": "Kamaran Family Townhouse",
        "name_ar": "تاون هاوس عائلي في كاماران",
        "best_en": "A family with a garden, BBQ and pool alley",
        "best_ar": "عيلة بجنينة وشوّاية وممر للبيسين",
        "desc_en": "A four-bedroom townhouse in Kamaran with a large garden, BBQ and a private alley to the communal pool.",
        "desc_ar": "تاون هاوس ٤ أوض في كاماران بجنينة كبيرة وشوّاية وممر خاص للبيسين المشترك.",
        "details_en": "This Kamaran townhouse has a ground-floor en-suite bedroom, a small bunk room with its own bathroom, and more bedrooms upstairs. The garden has a pergola, seating, a BBQ and an outdoor kitchenette, with a private alley to the large communal pool.",
        "details_ar": "التاون هاوس في كاماران فيه أوضة بحمامها في الأرضي وأوضة سراير دورين بحمامها، وأوض فوق. الجنينة فيها برجولا وقعدة وشوّاية ومطبخ برّه، وممر خاص للبيسين الكبير.",
    },
    "1691106777859776581": {
        "name_en": "New Marina Three-Bedroom Retreat",
        "name_ar": "شقة ٣ أوض في المارينا الجديدة",
        "best_en": "Marina and sea views with a residents’ pool",
        "best_ar": "فيو مارينا وبحر وبيسين للسكان",
        "desc_en": "A three-bedroom apartment in New Marina with a large balcony over the marina and sea, and a pool for residents downstairs.",
        "desc_ar": "شقة ٣ أوض في المارينا الجديدة ببلكونة كبيرة على المارينا والبحر، وبيسين للسكان تحت.",
        "details_en": "This New Marina apartment sleeps six in three bedrooms. The living room opens onto a terrace with marina and sea views. The beach is a three-minute walk, Abu Tig is close by, and the building pool is downstairs.",
        "details_ar": "الشقة بتنام ستة في ٣ أوض. الريسبشن بيفتح على تراس بفيو المارينا والبحر. الشاطئ ٣ دقايق مشي، وأبو تيج قريب، وبيسين العمارة تحت.",
    },
    "1691237253688579104": {
        "name_en": "Downtown Lagoon Three-Bedroom Apartment",
        "name_ar": "شقة ٣ أوض على لاجون وسط البلد",
        "best_en": "A central family stay on the lagoon",
        "best_ar": "إقامة عائلية في النص على اللاجون",
        "desc_en": "A renovated three-bedroom apartment with a large lagoon balcony, five minutes’ walk from Downtown.",
        "desc_ar": "شقة ٣ أوض متجددة ببلكونة كبيرة على اللاجون، خمس دقايق مشي من وسط البلد.",
        "details_en": "This renovated apartment has three bedrooms, including a smaller bunk room for children, and three and a half bathrooms. The terrace looks over the open-sea lagoon, and two sun loungers wait downstairs by the water.",
        "details_ar": "الشقة المتجددة ٣ أوض، منهم أوضة سراير دورين للأطفال، و٣ حمامات ونص. التراس على لاجون البحر المفتوح، وتحت شازلونجين على المية.",
    },
    "1731737702301122849": {
        "name_en": "Shedwan Lagoon Townhouse",
        "name_ar": "تاون هاوس شدوان على اللاجون",
        "best_en": "A waterfront townhouse with a private jacuzzi",
        "best_ar": "تاون هاوس على المية بجاكوزي خاص",
        "desc_en": "A four-bedroom waterfront townhouse in Shedwan with lagoon views, a private garden and a private jacuzzi.",
        "desc_ar": "تاون هاوس ٤ أوض على المية في شدوان بفيو لاجون وجنينة خاصة وجاكوزي خاص.",
        "details_en": "This Shedwan townhouse has four bedrooms and four bathrooms. The ground floor opens onto the garden and lagoon, with an outdoor kitchen and a private jacuzzi. The compound pool is about fifty metres away.",
        "details_ar": "التاون هاوس في شدوان ٤ أوض و٤ حمامات. الدور الأرضي بيفتح على الجنينة واللاجون، وفيه مطبخ برّه وجاكوزي خاص. بيسين الكمبوند على بعد حوالي خمسين متر.",
    },
    "1748618160045341228": {
        "name_en": "Mangroovy M9 Sea-View Apartment",
        "name_ar": "شقة مانجروفي إم ٩ بفيو بحر",
        "best_en": "A rooftop and sea view in Mangroovy",
        "best_ar": "سطح وفيو بحر في مانجروفي",
        "desc_en": "A beachfront one-bedroom apartment in Mangroovy M9 with a sea-view balcony, a rooftop and access to the beach and pool.",
        "desc_ar": "شقة أوضة واحدة على البحر في مانجروفي إم ٩ ببلكونة بفيو بحر وسطح ودخول للشاطئ والبيسين.",
        "details_en": "This second-floor Mangroovy apartment has an en-suite queen bedroom, a guest toilet, a living area and a large rooftop upstairs. Guests walk straight to the beach and can use the large shared pool.",
        "details_ar": "الشقة في الدور التاني في مانجروفي، أوضة كوين بحمامها وحمام ضيوف وريسبشن وسطح كبير فوق. الضيوف بيوصلوا الشاطئ على طول ويستخدموا البيسين الكبير.",
    },
    "1782582728700917563": {
        "name_en": "Maraya Poolfront Studio",
        "name_ar": "استوديو ماريا على البيسين",
        "best_en": "A compact studio with a pool terrace",
        "best_ar": "استوديو صغير بتراس على البيسين",
        "desc_en": "A furnished studio in Maraya with a private terrace over the communal pool.",
        "desc_ar": "استوديو مفروش في ماريا بتراس خاص على البيسين المشترك.",
        "details_en": "This 40 m² Maraya studio has a private terrace over the pool, two single beds and a fully equipped kitchenette. A fold-up bed can take a third guest. The sea is a short drive away.",
        "details_ar": "الاستوديو حوالي ٤٠ متر في ماريا، تراس خاص على البيسين وسريرين سنجل ومطبخ صغير كامل. سرير إضافي ياخد فرد تالت. البحر مشوار قصير بالعربية.",
    },
    "1784612478659623529": {
        "name_en": "Kamaran Pool View Apartment",
        "name_ar": "شقة كاماران بفيو البيسين",
        "best_en": "Two en-suite bedrooms over the pool",
        "best_ar": "أوضتين كل واحدة بحمامها على البيسين",
        "desc_en": "A newly built two-bedroom apartment in Kamaran with en-suite bathrooms and a balcony over the communal pool.",
        "desc_ar": "شقة أوضتين جديدة في كاماران، كل أوضة بحمامها، وبلكونة على البيسين المشترك.",
        "details_en": "This 90 m² Kamaran apartment has two en-suite bedrooms, a sofa bed in the living room and a balcony looking over the pool and palms. Guests can use the shared swimming pool throughout the stay.",
        "details_ar": "الشقة حوالي ٩٠ متر في كاماران، أوضتين كل واحدة بحمامها وكنبة سرير في الريسبشن وبلكونة على البيسين والنخل. الضيوف يستخدموا البيسين طول الإقامة.",
    },
    "1792767747966321883": {
        "name_en": "Tawila Lagoon Townhouse",
        "name_ar": "تاون هاوس تاويلا على اللاجون",
        "best_en": "A lagoon terrace with loungers on the sand",
        "best_ar": "تراس لاجون وشازلونج على الرملة",
        "desc_en": "A three-bedroom townhouse in Tawila on the lagoon, with a private terrace and sun loungers on the sand.",
        "desc_ar": "تاون هاوس ٣ أوض في تاويلا على اللاجون، بتراس خاص وشازلونج على الرملة.",
        "details_en": "This 135 m² townhouse opens from the living room onto a private terrace with a sunken lounge, pergola and outdoor dining. Loungers sit on the sand by the lagoon, and a balcony upstairs looks over the water. Guests share the compound pool.",
        "details_ar": "التاون هاوس حوالي ١٣٥ متر، الريسبشن بيفتح على تراس خاص بصالة غاطسة وبرجولا وسفرة برّه. الشازلونج على رملة اللاجون، وفوق بلكونة على المية. البيسين مشترك مع الكمبوند.",
    },
    "1792884419216888736": {
        "name_en": "Lagoon Front Pool Villa",
        "name_ar": "فيلا على اللاجون ببيسين خاص",
        "best_en": "Ten guests, a large private pool and a lagoon garden",
        "best_ar": "عشر أفراد وبيسين كبير خاص وجنينة على اللاجون",
        "desc_en": "A five-bedroom lagoon-front villa with a 14 × 8 m private pool, pergolas, a jetty and space for ten guests.",
        "desc_ar": "فيلا ٥ أوض على اللاجون ببيسين خاص ١٤ × ٨ متر وبرجولات ومرسى صغير ومكان لعشر أفراد.",
        "details_en": "This 300 m² villa sits on the lagoon with a large private pool, sunbeds, covered pergolas, a gazebo bar, a BBQ and outdoor dining. The garden reaches the water, with loungers, a hammock and a small jetty.",
        "details_ar": "الفيلا حوالي ٣٠٠ متر على اللاجون، بيسين خاص كبير وشازلونج وبرجولات مغطاة وجازيبو بار وشوّاية وسفرة برّه. الجنينة بتوصل للمية، وفيها شازلونج وأرجوحة ومرسى صغير.",
    },
    "1793445102138963134": {
        "name_en": "Hills Seafront Villa",
        "name_ar": "فيلا هيلز على البحر",
        "best_en": "A heated pool, a jetty and Downtown on foot",
        "best_ar": "بيسين مدفّى ومرسى ووسط البلد مشي",
        "desc_en": "A seafront villa in the Hills with a private heated pool, a garden and direct sea access from the jetty.",
        "desc_ar": "فيلا على البحر في هيلز ببيسين مدفّى خاص وجنينة ونزول للبحر من المرسى تحت.",
        "details_en": "This Hills villa has three en-suite bedrooms plus a smaller extra room. The garden has pergolas, a BBQ, an outdoor kitchenette and a heated pool looking over the sea, with a jetty downstairs. Downtown is within walking distance.",
        "details_ar": "الفيلا في هيلز ٣ أوض كل واحدة بحمامها وأوضة صغيرة زيادة. الجنينة فيها برجولات وشوّاية ومطبخ برّه وبيسين مدفّى على البحر، والمرسى تحت. وسط البلد مشي.",
    },
    "1793445903100386551": {
        "name_en": "Nubian Lagoon Villa",
        "name_ar": "فيلا نوبية على اللاجون",
        "best_en": "Nubian architecture on the lagoon shore",
        "best_ar": "عمارة نوبية على شط اللاجون",
        "desc_en": "A four-bedroom Nubian-style villa on the lagoon in Old Nubia, with white domes, a garden and a sandy shore.",
        "desc_ar": "فيلا ٤ أوض بطراز نوبي على اللاجون في النوبيا القديمة، بقباب بيضا وجنينة وشط رملي.",
        "details_en": "This 200 m² villa is built in the local Nubian style, with vaulted ceilings and coloured-glass arches. The garden opens onto the sandy lagoon shore, with a pergola terrace, lawn, outdoor bar and a rooftop lounge.",
        "details_ar": "الفيلا حوالي ٢٠٠ متر بطراز نوبي، بأسقف عقود وشبابيك زجاج ملوّن. الجنينة بتفتح على شط اللاجون الرملي، وفيها تراس برجولا ونجيلة وبار برّه وصالة سطح.",
    },
    "1794106451984134036": {
        "name_en": "Sholan Heated Pool Apartment",
        "name_ar": "شقة شولان ببيسين مدفّى",
        "best_en": "A private courtyard pool in Sholan",
        "best_ar": "بيسين خاص في حوش شولان",
        "desc_en": "A two-bedroom apartment in Sholan with a private courtyard, BBQ and a private heated pool.",
        "desc_ar": "شقة أوضتين في شولان بحوش خاص وشوّاية وبيسين مدفّى خاص.",
        "details_en": "This Sholan apartment has a fully equipped kitchen, a dining table for four and a living room that opens onto a courtyard with a private heated pool, loungers and a BBQ. Downtown, Abu Tig and the beaches are about ten minutes away.",
        "details_ar": "الشقة في شولان فيها مطبخ كامل وسفرة لأربعة وريسبشن بيفتح على حوش ببيسين مدفّى خاص وشازلونج وشوّاية. وسط البلد وأبو تيج والشواطئ حوالي عشر دقايق.",
    },
    "1795523797666963365": {
        "name_en": "South Marina Central Apartment",
        "name_ar": "شقة ساوث مارينا في النص",
        "best_en": "A central two-bedroom with pool loungers",
        "best_ar": "أوضتين في النص وشازلونج على البيسين",
        "desc_en": "A two-bedroom apartment in South Marina, walking distance from Abu Tig and Downtown, with a balcony over the shared pool.",
        "desc_ar": "شقة أوضتين في ساوث مارينا، مشي لأبو تيج ووسط البلد، وبلكونة على البيسين المشترك.",
        "details_en": "This central two-bedroom apartment has an open-plan kitchen, a dining table for four and a balcony over the pool. The master bedroom has a queen bed and en-suite; the second has two singles. Two loungers are reserved at the communal pool.",
        "details_ar": "الشقة أوضتين في النص، مطبخ مفتوح وسفرة لأربعة وبلكونة على البيسين. الأوضة الرئيسية كوين وحمام خاص، والتانية سريرين سنجل. فيه شازلونجين محجوزين على البيسين المشترك.",
    },
    "1795524358533188791": {
        "name_en": "Abu Tig Courtyard Apartment",
        "name_ar": "شقة بحوش في أبو تيج",
        "best_en": "Two private courtyards in the heart of the marina",
        "best_ar": "حوشين خاصين في قلب المارينا",
        "desc_en": "A renovated two-bedroom apartment in Abu Tig Marina with elegant interiors and two private courtyards.",
        "desc_ar": "شقة أوضتين متجددة في أبو تيج مارينا بتشطيب أنيق وحوشين خاصين.",
        "details_en": "This Abu Tig apartment has an open-plan kitchen, a large dining table and a living room that opens onto a private inner courtyard. A second courtyard sits off the sleeping wing. The marina restaurants are a short walk away.",
        "details_ar": "الشقة في أبو تيج فيها مطبخ مفتوح وسفرة كبيرة وريسبشن بيفتح على حوش داخلي خاص. الحوش التاني جنب أوض النوم. مطاعم المارينا مشي قصير.",
    },
    "1795525389728630472": {
        "name_en": "Mangroovy M9 Beach Apartment",
        "name_ar": "شقة مانجروفي إم ٩ على الشاطئ",
        "best_en": "A couple with beach and pool access",
        "best_ar": "اتنين بدخول للشاطئ والبيسين",
        "desc_en": "A bright one-bedroom apartment in Mangroovy M9, steps from the Red Sea, with beach and pool access.",
        "desc_ar": "شقة أوضة واحدة منوّرة في مانجروفي إم ٩، خطوتين من البحر الأحمر، ودخول للشاطئ والبيسين.",
        "details_en": "On the first floor of Mangroovy M9, this one-bedroom apartment has an open-plan kitchen, a living and dining area, a full bathroom and a king bedroom. The beach and the large shared pool are both a few steps away.",
        "details_ar": "الشقة في الدور الأول في مانجروفي إم ٩، مطبخ مفتوح وريسبشن وسفرة وحمام كامل وأوضة كينج. الشاطئ والبيسين الكبير خطوتين.",
    },
    "1821830219529779431": {
        "name_en": "Shedwan Private Pool Villa",
        "name_ar": "فيلا شدوان ببيسين خاص",
        "best_en": "Four en-suite bedrooms and a private pool",
        "best_ar": "٤ أوض كل واحدة بحمامها وبيسين خاص",
        "desc_en": "A four-bedroom villa in Shedwan with a private pool, garden, terrace and views toward the lake and mountains.",
        "desc_ar": "فيلا ٤ أوض في شدوان ببيسين خاص وجنينة وتراس وفيو ناحية البحيرة والجبل.",
        "details_en": "This 250 m² Shedwan villa has four en-suite bedrooms over two levels. Outside are a private pool, garden, patio, outdoor dining, a BBQ, a terrace and a balcony, with views over the lake and mountains. Private parking is included.",
        "details_ar": "الفيلا حوالي ٢٥٠ متر في شدوان، ٤ أوض كل واحدة بحمامها على دورين. برّه بيسين خاص وجنينة وباتيو وسفرة برّه وشوّاية وتراس وبلكونة، وفيو على البحيرة والجبل. وفيه جراج خاص.",
    },
    "1821899254110294810": {
        "name_en": "South Golf Heated Pool Villa",
        "name_ar": "فيلا ساوث جولف ببيسين مدفّى",
        "best_en": "A heated pool and a private roof terrace",
        "best_ar": "بيسين مدفّى وسطح خاص",
        "desc_en": "A four-bedroom villa in South Golf with a private heated pool, garden and a private roof terrace.",
        "desc_ar": "فيلا ٤ أوض في ساوث جولف ببيسين مدفّى خاص وجنينة وسطح خاص.",
        "details_en": "This 250 m² South Golf villa is set over three levels. The private heated pool sits in the garden with a patio, outdoor dining and a BBQ. A balcony and roof terrace add more outdoor space, and parking is private.",
        "details_ar": "الفيلا حوالي ٢٥٠ متر في ساوث جولف على ٣ أدوار. البيسين المدفّى الخاص في الجنينة مع باتيو وسفرة برّه وشوّاية. البلكونة والسطح بيزودوا مساحة برّه، والجراج خاص.",
    },
    "1821935276557642887": {
        "name_en": "Maraya Pool Terrace Apartment",
        "name_ar": "شقة ماريا بتراس على البيسين",
        "best_en": "A big terrace over the compound pool",
        "best_ar": "تراس كبير على بيسين الكمبوند",
        "desc_en": "A two-bedroom apartment in Maraya with a large private terrace over the shared pool, sleeping up to five.",
        "desc_ar": "شقة أوضتين في ماريا بتراس خاص كبير على البيسين المشترك، بتنام لحد خمسة.",
        "details_en": "This 80 m² first-floor apartment has two bedrooms, a sofa bed and a large terrace with outdoor furniture over the compound pool. A balcony adds a second outdoor spot. Guests can use the shared pool.",
        "details_ar": "الشقة حوالي ٨٠ متر في الدور الأول، أوضتين وكنبة سرير وتراس كبير بفرش برّه على بيسين الكمبوند. البلكونة مكان تاني برّه. الضيوف يستخدموا البيسين المشترك.",
    },
    "1835439348956059544": {
        "name_en": "Upper Nubia Lake Townhouse",
        "name_ar": "تاون هاوس النوبيا العليا على البحيرة",
        "best_en": "Lake loungers ten minutes from Abu Tig",
        "best_ar": "شازلونج على البحيرة وعشر دقايق من أبو تيج",
        "desc_en": "A three-bedroom townhouse in Upper Nubia overlooking the lake, with sun loungers on the lake beach.",
        "desc_ar": "تاون هاوس ٣ أوض في النوبيا العليا على البحيرة، ومعاه شازلونج على شاطئ البحيرة.",
        "details_en": "This Upper Nubia townhouse opens from the ground-floor living area onto a terrace by the lake. An en-suite bedroom is downstairs; two more queen bedrooms upstairs share a lake-view balcony. Abu Tig Marina is about a ten-minute walk.",
        "details_ar": "التاون هاوس في النوبيا العليا، الريسبشن في الأرضي بيفتح على تراس جنب البحيرة. تحت أوضة بحمامها، وفوق أوضتين كوين وبلكونة على البحيرة. أبو تيج مارينا حوالي عشر دقايق مشي.",
    },
    "1836254222768293343": {
        "name_en": "New Marina Three-Bedroom Terrace",
        "name_ar": "شقة ٣ أوض بتراس في المارينا الجديدة",
        "best_en": "Three en-suite bedrooms and a marina terrace",
        "best_ar": "٣ أوض كل واحدة بحمامها وتراس على المارينا",
        "desc_en": "A ground-floor three-bedroom apartment in New Marina with a private terrace, outdoor dining and a BBQ over the marina.",
        "desc_ar": "شقة ٣ أوض في الدور الأرضي في المارينا الجديدة بتراس خاص وسفرة برّه وشوّاية على المارينا.",
        "details_en": "This 160 m² New Marina apartment has three en-suite bedrooms: one king and two queens. The private terrace looks over the marina and is set up for outdoor meals. It sleeps six guests plus an infant.",
        "details_ar": "الشقة حوالي ١٦٠ متر في المارينا الجديدة، ٣ أوض كل واحدة بحمامها: كينج واثنين كوين. التراس الخاص على المارينا ومتجهز للأكل برّه. بتنام ستة أفراد وطفل رضيع.",
    },
    "1836304736945420813": {
        "name_en": "Shedwan Garden Apartment",
        "name_ar": "شقة جنينة في شدوان",
        "best_en": "A garden terrace with lake views",
        "best_ar": "تراس جنينة بفيو البحيرة",
        "desc_en": "A ground-floor two-bedroom apartment in Shedwan with a large terrace and garden over the lake, plus a shared pool nearby.",
        "desc_ar": "شقة أوضتين في الدور الأرضي في شدوان بتراس وجنينة كبار على البحيرة، والبيسين المشترك قريب.",
        "details_en": "This Shedwan apartment has two en-suite bedrooms, a guest toilet and a living room that opens onto a spacious terrace and garden with lake views. The shared pool is a few steps away.",
        "details_ar": "الشقة في شدوان أوضتين كل واحدة بحمامها وحمام ضيوف وريسبشن بيفتح على تراس وجنينة واسعين بفيو البحيرة. البيسين المشترك خطوتين.",
    },
    "1841575814370450444": {
        "name_en": "Ancient Hills Pool Apartment",
        "name_ar": "شقة أنشنت هيلز ببيسين خاص",
        "best_en": "A private pool and lagoon view",
        "best_ar": "بيسين خاص وفيو لاجون",
        "desc_en": "A three-bedroom ground-floor apartment in Ancient Hills with a private pool, terrace, garden and lagoon view.",
        "desc_ar": "شقة ٣ أوض في الدور الأرضي في أنشنت هيلز ببيسين خاص وتراس وجنينة وفيو لاجون.",
        "details_en": "This 160 m² Ancient Hills apartment has three bedrooms, a private pool, a terrace, a balcony and a garden looking over the lagoon. Outdoor furniture makes it easy to eat outside. It sleeps six guests plus an infant.",
        "details_ar": "الشقة حوالي ١٦٠ متر في أنشنت هيلز، ٣ أوض وبيسين خاص وتراس وبلكونة وجنينة على اللاجون. الفرش برّه يسهّل الأكل في الهوا. بتنام ستة أفراد وطفل رضيع.",
    },
    "1841592917450652985": {
        "name_en": "The Nines Golf Pool Villa",
        "name_ar": "فيلا ذا ناينز ببيسين على الجولف",
        "best_en": "A golf villa with a private pool",
        "best_ar": "فيلا جولف ببيسين خاص",
        "desc_en": "A villa in The Nines with three bedrooms plus a nanny room, a private pool and golf-course views.",
        "desc_ar": "فيلا في ذا ناينز بثلاث أوض وأوضة للمربية، وبيسين خاص وفيو على الجولف.",
        "details_en": "This 170 m² villa in The Nines has three bedrooms, a nanny room, a private pool, terrace, balcony and garden with views over the pool and golf course. Outdoor furniture and a BBQ are set up for evenings outside.",
        "details_ar": "الفيلا حوالي ١٧٠ متر في ذا ناينز، ٣ أوض وأوضة للمربية وبيسين خاص وتراس وبلكونة وجنينة بفيو البيسين والجولف. الفرش برّه والشوّاية جاهزين للقعدة.",
    },
    "1841621746760372029": {
        "name_en": "Sabina Ground-Floor Garden Apartment",
        "name_ar": "شقة جنينة أرضية في سابينا",
        "best_en": "A couple with a garden terrace on the lagoon",
        "best_ar": "اتنين بتراس جنينة على اللاجون",
        "desc_en": "A ground-floor one-bedroom apartment in Sabina with a terrace and patio opening onto the garden and lagoon.",
        "desc_ar": "شقة أوضة واحدة في الدور الأرضي في سابينا بتراس وباتيو بيفتحوا على الجنينة واللاجون.",
        "details_en": "This 80 m² Sabina apartment has a king bedroom, one bathroom, and a terrace and patio onto the garden with lagoon views. The shared pool is close by. It sleeps two guests plus an infant.",
        "details_ar": "الشقة حوالي ٨٠ متر في سابينا، أوضة كينج وحمام، وتراس وباتيو على الجنينة بفيو اللاجون. البيسين المشترك قريب. بتنام فردين وطفل رضيع.",
    },
    "1841638901724621527": {
        "name_en": "Sabina Pool and Lagoon Apartment",
        "name_ar": "شقة سابينا على البيسين واللاجون",
        "best_en": "A balcony over the pool and lagoon",
        "best_ar": "بلكونة على البيسين واللاجون",
        "desc_en": "A first-floor one-bedroom apartment in Sabina with an en-suite bathroom and a balcony over the shared pool and lagoon.",
        "desc_ar": "شقة أوضة واحدة في الدور الأول في سابينا بحمام خاص وبلكونة على البيسين المشترك واللاجون.",
        "details_en": "This 80 m² Sabina apartment has a king bedroom with an en-suite shower and a balcony with outdoor furniture over the pool and lagoon. It sleeps two guests plus an infant.",
        "details_ar": "الشقة حوالي ٨٠ متر في سابينا، أوضة كينج بحمام بدش وبلكونة بفرش برّه على البيسين واللاجون. بتنام فردين وطفل رضيع.",
    },
}

NEIGHBORHOODS = [
    ("downtown", r"downtown|kafr|central - lagoon|italian compound"),
    ("scarab", r"scarab"),
    ("southmarina", r"south marina"),
    ("newmarina", r"new marina"),
    ("marina", r"abu tig"),
    ("westgolf", r"steigenberger|golf steigenberger"),
    ("southgolf", r"south golf"),
    ("thenines", r"the nines|nines"),
    ("kamaran", r"kamaran"),
    ("sabina", r"sabina"),
    ("ancient", r"ancient sands"),
    ("ancienthills", r"ancient hills"),
    ("hills", r"\bhills\b"),
    ("tawila", r"tawila"),
    ("whitevillas", r"white villa"),
    ("mangroovy", r"mangroovy"),
    ("cyan", r"\bcyan\b"),
    ("shedwan", r"shedwan"),
    ("maraya", r"maraya"),
    ("sholan", r"sholan"),
    ("uppernubia", r"upper nubia"),
    ("oldnubia", r"old nubia|nubian|nubia"),
]


def parse_num(label: str, pattern: str, default: float = 0) -> float:
    m = re.search(pattern, label, re.I)
    return float(m.group(1)) if m else default


def specs(overview: list[str], capacity: int) -> dict:
    joined = " · ".join(overview)
    guests = int(parse_num(joined, r"(\d+)\s+guests?\b", capacity) or capacity)
    bedrooms = int(parse_num(joined, r"(\d+)\s+bedrooms?\b", 1) or 1)
    beds = int(parse_num(joined, r"(\d+)\s+beds?\b", bedrooms) or bedrooms)
    baths = parse_num(joined, r"([\d.]+)\s+baths?\b", 1) or 1
    if baths == int(baths):
        baths = int(baths)
    return {"maxGuests": guests, "bedrooms": bedrooms, "beds": beds, "bathrooms": baths}


def haystack(L: dict) -> str:
    parts = [L.get("title") or "", L.get("drive_path") or "", L.get("neighborhood") or "", " ".join(L.get("areas") or [])]
    return " ".join(parts).lower()


def neighborhood(L: dict) -> str:
    text = haystack(L)
    # Prefer drive path / explicit neighborhood over generic "marina" mentions.
    drive = (L.get("drive_path") or "").lower()
    nbh = (L.get("neighborhood") or "").lower()
    title = (L.get("title") or "").lower()
    preferred = f"{drive} {nbh} {title}"
    for key, pat in NEIGHBORHOODS:
        if re.search(pat, preferred):
            return key
    for key, pat in NEIGHBORHOODS:
        if re.search(pat, text):
            return key
    return "downtown"


def kind_of(L: dict) -> str:
    drive = (L.get("drive_path") or "").lower()
    ptype = (L.get("property_type") or "").lower()
    title = (L.get("title") or "").lower()
    if "villa" in drive or "villa" in ptype or "villa" in title:
        return "villa"
    if "townhouse" in drive or "townhouse" in ptype or "townhouse" in title or "duplex" in title:
        return "townhouse"
    if "penthouse" in title:
        return "penthouse"
    if "chalet" in title:
        return "chalet"
    return "apartment"


def blob(L: dict) -> str:
    bits = [L.get("title") or "", L.get("long_description") or "", L.get("drive_path") or ""]
    for s in L.get("sections") or []:
        if (s.get("title") or "") == "Other things to note":
            continue
        bits.append(s.get("text") or "")
    return " ".join(bits).lower()


def features_and_deep(L: dict, kind: str, area: str, guests: int) -> tuple[list[str], list[str]]:
    t = blob(L)
    features: list[str] = []
    deep: list[str] = [kind, "wifi", "freecancel"]
    sea = bool(re.search(r"sea view|seafront|sea front|beachfront|red sea|open sea|panoramic sea", t))
    lagoon = bool(re.search(r"lagoon|lake view|lake beach", t))
    marina = area in {"marina", "newmarina", "southmarina"} or "marina" in t
    golf = area in {"westgolf", "southgolf", "thenines"} or "golf" in t
    private_pool = bool(re.search(r"private (heated )?pool|private plunge|own private heated pool|plunge pool", t)) and "shared" not in (L.get("drive_path") or "").lower()
    if "no pool" in (L.get("drive_path") or "").lower() and "private pool" not in t:
        private_pool = False
    heated = "heated pool" in t or "heated swimming" in t
    garden = bool(re.search(r"garden|courtyard", t))
    bbq = "bbq" in t or "barbecue" in t or "barbeque" in t
    beach = bool(re.search(r"beachfront|private beach|direct access to the beach|steps from the (red sea|beach)", t))
    poolview = "pool" in t
    if sea:
        features.append("sea")
        deep.append("seaview")
    if lagoon:
        deep.append("lagoonview")
        if re.search(r"lagoon access|lagoonfront|lagoon-front|lagoon front|on the lagoon|sandy lagoon", t):
            deep.append("lagoonaccess")
    if marina:
        features.append("marina")
    if golf:
        features.append("golf")
        deep.append("golfaccess")
    if guests >= 4:
        features.append("family")
        deep.append("kidfriendly")
    if area == "mangroovy":
        features.append("kite")
        deep.append("kiteaccess")
        deep.append("beachfront")
    if private_pool:
        features.append("pool")
        deep.append("privatepool")
    if heated:
        deep.append("heatedpool")
    if garden:
        deep.append("garden")
    if bbq:
        deep.append("bbq")
    if beach and "beachfront" not in deep:
        deep.append("beachfront")
    if poolview:
        deep.append("poolview")
    if kind == "villa":
        deep.append("parking")
    # unique preserve order
    def uniq(xs: list[str]) -> list[str]:
        seen = set()
        out = []
        for x in xs:
            if x not in seen:
                seen.add(x)
                out.append(x)
        return out
    return uniq(features), uniq(deep)


def nightly_rate(kind: str, bedrooms: int) -> int:
    table = {
        ("apartment", 1): 7500,
        ("apartment", 2): 11500,
        ("apartment", 3): 16500,
        ("townhouse", 3): 18500,
        ("townhouse", 4): 23500,
        ("villa", 3): 27000,
        ("villa", 4): 36000,
        ("villa", 5): 46000,
    }
    if (kind, bedrooms) in table:
        return table[(kind, bedrooms)]
    if kind == "villa":
        return min(48000, 18000 + bedrooms * 5000)
    if kind == "townhouse":
        return min(28000, 12000 + bedrooms * 2500)
    return min(20000, 5500 + bedrooms * 3500)


def photo_base(url: str) -> str:
    return url.split("?")[0]


BANNED_LINE = re.compile(
    r"airbnb|nest in|cl[eé]mence|superhost|qr code|orascom|passport|national id|"
    r"other things to note|town management|marriage contract|under 21|"
    r"star rating|review count|\b\d\.\d{1,2}\s*/\s*5\b",
    re.I,
)


def clean_copy(text: str) -> str:
    if not text:
        return ""
    text = text.replace("\u00a0", " ")
    chunks = []
    for raw in re.split(r"\n+", text):
        line = raw.strip(" \t-•*")
        if not line:
            continue
        if BANNED_LINE.search(line):
            continue
        if re.search(r"please read|access info|deadline", line, re.I) and re.search(r"gouna|guest", line, re.I):
            continue
        chunks.append(re.sub(r"\s+", " ", line))
    return "\n\n".join(chunks).strip()


def section_text(L: dict, title: str | None) -> str:
    for s in L.get("sections") or []:
        if (s.get("title") or None) == title:
            return s.get("text") or ""
    return ""


def full_details(L: dict, fallback: str) -> str:
    parts = []
    intro = clean_copy(section_text(L, None) or (L.get("long_description") or ""))
    space = clean_copy(section_text(L, "The space"))
    access = clean_copy(section_text(L, "Guest access"))
    if intro:
        parts.append(intro)
    if space and space not in intro:
        parts.append(space)
    if access and access not in intro and len(access) < 280:
        parts.append(access)
    text = "\n\n".join(parts).strip()
    return text or fallback


def space_breakdown(L: dict, fallback: str) -> str:
    space = clean_copy(section_text(L, "The space"))
    return space or fallback


def pick_gallery(photos: list[dict]) -> dict[str, str]:
    def first(*needles: str) -> str | None:
        for ph in photos:
            room = (ph.get("room") or "").lower()
            if any(n in room for n in needles):
                return photo_base(ph["url_2560"])
        return None
    urls = [photo_base(p["url_2560"]) for p in photos]
    view = first("exterior", "pool", "balcony", "terrace", "patio", "garden") or urls[0]
    living = first("living") or urls[min(1, len(urls) - 1)]
    bedrooms = first("bedroom") or urls[min(2, len(urls) - 1)]
    terrace = first("pool", "terrace", "balcony", "patio", "garden", "exterior") or urls[-1]
    return {"view": view, "living": living, "bedrooms": bedrooms, "terrace": terrace}


def amenities_of(deep: list[str], features: list[str]) -> list[str]:
    labels = {
        "privatepool": "Private pool",
        "heatedpool": "Heated pool",
        "garden": "Garden",
        "bbq": "BBQ",
        "wifi": "Wi-Fi",
        "parking": "Parking",
        "seaview": "Sea view",
        "lagoonview": "Lagoon view",
        "beachfront": "Beach access",
        "poolview": "Pool view",
        "lagoonaccess": "Lagoon access",
        "golfaccess": "Golf nearby",
        "kiteaccess": "Kite beach nearby",
    }
    out = []
    for k, lab in labels.items():
        if k in deep:
            out.append(lab)
    if "marina" in features and "Marina nearby" not in out:
        out.append("Marina nearby")
    return out


def load_listings() -> list[dict]:
    for p in AUDIT_CANDIDATES:
        if p.exists():
            data = json.loads(p.read_text())
            if "airbnb" in data:
                listings = []
                for L in data["airbnb"]["listings"]:
                    listings.append({
                        "id": L["id"],
                        "title": L["title"],
                        "property_type": L["property_type"],
                        "overview": L["overview_items"],
                        "capacity": L["person_capacity"],
                        "areas": L.get("areas_mentioned"),
                        "neighborhood": L.get("neighborhood"),
                        "drive_path": L.get("drive_path"),
                        "photos": L["photos"],
                        "long_description": L.get("long_description"),
                        "sections": L.get("description_sections") or [],
                    })
                return listings
            return data
    raise SystemExit("audit file not found")


def main() -> None:
    listings = load_listings()
    if len(listings) != 55:
        raise SystemExit(f"expected 55 listings, got {len(listings)}")
    missing = [L["id"] for L in listings if L["id"] not in COPY]
    if missing:
        raise SystemExit(f"missing copy for {missing}")
    units = []
    for L in listings:
        copy = COPY[L["id"]]
        sp = specs(L["overview"], L["capacity"])
        area = neighborhood(L)
        kind = kind_of(L)
        features, deep = features_and_deep(L, kind, area, sp["maxGuests"])
        photos = [{"url": photo_base(p["url_2560"]), "room": p.get("room") or None} for p in L["photos"] if p.get("url_2560")]
        if not photos:
            raise SystemExit(f"no photos for {L['id']}")
        if [p["url"] for p in photos] != [photo_base(p["url_2560"]) for p in L["photos"] if p.get("url_2560")]:
            raise SystemExit(f"photo order changed for {L['id']}")
        gallery = pick_gallery(L["photos"])
        rate = nightly_rate(kind, sp["bedrooms"])
        details_en = full_details(L, copy["details_en"])
        space_en = space_breakdown(L, copy["details_en"])
        units.append({
            "id": f"g{L['id'][-8:]}",
            "sourceId": L["id"],
            "area": area,
            "kind": kind,
            "image": photos[0]["url"],
            "gallery": gallery,
            "photos": photos,
            "bedrooms": sp["bedrooms"],
            "beds": sp["beds"],
            "bathrooms": sp["bathrooms"],
            "maxGuests": sp["maxGuests"],
            "nightlyRate": rate,
            "cleaningFee": 600 + sp["bedrooms"] * 200,
            "freeCancelDays": 7 if kind == "apartment" else 10,
            "features": features,
            "deep": deep,
            "amenities": amenities_of(deep, features),
            "text": {
                "en": {
                    "name": copy["name_en"],
                    "bestFor": copy["best_en"],
                    "description": copy["desc_en"],
                    "details": details_en,
                    "space": space_en,
                },
                "ar": {
                    "name": copy["name_ar"],
                    "bestFor": copy["best_ar"],
                    "description": copy["desc_ar"],
                    "details": copy["details_ar"],
                    "space": copy["details_ar"],
                },
            },
        })
    out = ROOT / "src" / "data" / "catalog.json"
    out.write_text(json.dumps(units, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {len(units)} units to {out}")
    kinds = {}
    areas = {}
    for u in units:
        kinds[u["kind"]] = kinds.get(u["kind"], 0) + 1
        areas[u["area"]] = areas.get(u["area"], 0) + 1
    print("kinds", kinds)
    print("areas", areas)
    # branding scan
    banned = re.compile(r"airbnb|nest in|cl[eé]mence|superhost|qr code|orascom|passport|national id|other things to note", re.I)
    src = {L["id"]: L for L in listings}
    for u in units:
        blob_txt = json.dumps(u["text"], ensure_ascii=False)
        if banned.search(blob_txt):
            raise SystemExit(f"banned text in {u['id']}: {banned.search(blob_txt).group(0)}")
        original = [photo_base(p["url_2560"]) for p in src[u["sourceId"]]["photos"]]
        got = [p["url"] for p in u["photos"]]
        if original != got:
            raise SystemExit(f"photo order mismatch for {u['id']}")


if __name__ == "__main__":
    main()
