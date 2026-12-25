/** Bilingual guest rules for /el-gouna-rules, drawn from El Gouna Community Rules 2026 and published guest road rules. */
export type RulesLang = 'ar' | 'en';

export interface RulesSection {
  id: string;
  title: Record<RulesLang, string>;
  intro?: Record<RulesLang, string>;
  bullets: Record<RulesLang, string[]>;
}

export const EL_GOUNA_RULES_PAGE = {
  heading: { ar: 'قواعد وسياسات مدينة الجونة', en: 'El Gouna Town Rules & Policies' },
  attribution: { ar: 'إدارة مدينة الجونة | elgouna.com', en: 'El Gouna Town Management | elgouna.com' },
  lead: {
    ar: 'هذه القواعد ملزمة لكل مستأجر ومرافق وزائر داخل الجونة طوال مدة الإقامة. اقرأها قبل الوصول، ويمكنك طباعتها أو حفظها PDF.',
    en: 'These rules bind every tenant, companion and visitor inside El Gouna for the whole stay. Read them before arrival. You can print this page or save it as a PDF.',
  },
  print: { ar: 'طباعة / حفظ PDF', en: 'Print / Save PDF' },
  sections: [
    {
      id: 'entry',
      title: { ar: 'دخول المدينة QR Code', en: 'Town entry QR Code' },
      intro: {
        ar: 'الدخول إلى الجونة يتم بتصريح ساري ورمز QR أو بطاقة دخول مطابقة لبيانات الضيف.',
        en: 'Entry to El Gouna requires a valid permit and a matching QR code or access card for each guest.',
      },
      bullets: {
        ar: [
          'يجب تسجيل المستأجرين والضيوف قبل الوصول، واستخراج تصريح دخول ساري لكل شخص.',
          'يُبرز كل ضيف رمز QR أو بطاقة الدخول مع بطاقة رقم قومي أو جواز سفر ساري مطابق لبيانات التصريح عند البوابة.',
          'يجوز لأمن الجونة رفض الدخول عند عدم تطابق الهوية، أو تجاوز العدد المصرح به، أو ظهور علامات سكر بيّن أو سلوك عدواني.',
          'الحد الأقصى للإشغال شخصان لكل غرفة نوم، ما لم تعتمد إدارة المجتمع خلاف ذلك.',
          'يُمنع التأجير من الباطن أو إدخال أشخاص غير مسجلين للإقامة في الوحدة.',
        ],
        en: [
          'Register every tenant and guest before arrival and obtain a valid entry permit for each person.',
          'At the gate, each guest must show the QR code or access card together with a valid national ID or passport that matches the permit.',
          'El Gouna security may refuse entry if identity does not match, occupancy is exceeded, or the guest is visibly intoxicated or aggressive.',
          'Maximum occupancy is two persons per bedroom, unless Community Care approves otherwise.',
          'Subletting and bringing unregistered people to stay in the unit are not allowed.',
        ],
      },
    },
    {
      id: 'general',
      title: { ar: 'القواعد العامة والضوضاء والحفلات', en: 'General rules, noise and parties' },
      bullets: {
        ar: [
          'تسري قواعد مجتمع الجونة على كل شخص موجود داخل المدينة طوال مدة الإقامة، والمستأجر مسؤول عن سلوكه وسلوك مرافقيه.',
          'تُخفض الموسيقى أو تُوقف بحلول الساعة ١٢ منتصف الليل من الأحد إلى الأربعاء، وبحلول الساعة ١ صباحاً يومي الخميس والجمعة.',
          'يُمنع أي ضجيج أو حفل أو نشاط يزعج الجيران، بما في ذلك الأصوات العالية من الأجهزة أو المركبات.',
          'يجب إبلاغ الجيران قبل أي تجمع يسبب موسيقى عالية، والحصول على الموافقات اللازمة من إدارة المجتمع.',
          'يُحظر إزعاج خصوصية السكان الآخرين داخل وحداتهم.',
          'يُمنع إلقاء المخلفات في غير الحاويات المخصصة، أو إتلاف الأشجار والمرافق، أو حرمان الآخرين من استخدام الأماكن المشتركة.',
          'يُمنع نشر الغسيل في الخارج بحيث يظهر من الطرق الرئيسية أو البحيرات.',
        ],
        en: [
          'El Gouna community rules apply to every person in town for the whole stay. The tenant is responsible for their own conduct and that of their companions.',
          'Music must be lowered or switched off by 12:00 AM Sunday to Wednesday, and by 1:00 AM on Thursday and Friday.',
          'Noise, parties or any activity that disturbs neighbours is not allowed, including loud devices or vehicles.',
          'Tell neighbours before any gathering with loud music, and obtain the required Community Care approvals.',
          'Do not interfere with another resident’s privacy inside their home.',
          'Do not litter, damage trees or facilities, or prevent others from using shared areas.',
          'Laundry must not be hung outdoors where it is visible from main roads or lagoons.',
        ],
      },
    },
    {
      id: 'roads',
      title: { ar: 'قواعد الطرق والقيادة والركن', en: 'Roads, driving and parking' },
      bullets: {
        ar: [
          'السرعة القصوى ٦٠ كم/س على الطرق المرصوفة و٤٠ كم/س على الطرق الترابية أو الرملية، مع تخفيف السرعة قرب المشاة والدراجات والجسور والمارينا ووسط المدينة.',
          'يجب حمل رخصة قيادة سارية، وعدم القيادة لمن هم دون ١٨ عاماً، وربط حزام الأمان، وعدم استخدام الهاتف أثناء القيادة.',
          'تُشغَّل الأنوار ليلاً وعند ضعف الرؤية، ويُمنع القيادة تحت تأثير المخدر أو الكحول، والقيادة عكس الاتجاه، والمناورات المتهورة.',
          'يكون الانتظار في الأماكن المخصصة فقط، ويُمنع الوقوف على الأرصفة أو ممرات الدراجات أو بما يعطل المداخل والطرق.',
          'يلتزم راكبو الدراجات النارية بارتداء الخوذة، وتستخدم الدراجات الهوائية مساراتها وتتبع إشارات المرور.',
        ],
        en: [
          'The speed limit is 60 km/h on paved roads and 40 km/h on dirt or sandy roads. Slow down near pedestrians, cyclists, bridges, the marina and downtown.',
          'Drivers must hold a valid licence, be at least 18, wear a seat belt, and must not use a mobile phone while driving.',
          'Use lights at night and in poor visibility. Driving under the influence, against traffic, or with reckless manoeuvres is prohibited.',
          'Park only in designated spaces. Do not park on pavements, bike lanes, or anywhere that blocks entrances or roads.',
          'Motorbike riders must wear a helmet. Bicycles must use cycle lanes and follow traffic signs.',
        ],
      },
    },
    {
      id: 'water',
      title: { ar: 'حمامات السباحة واللاجون', en: 'Swimming pools and lagoons' },
      bullets: {
        ar: [
          'يجب ارتداء ملابس سباحة مناسبة في المسابح، ولا يُسمح بالملابس القطنية الفضفاضة أو لباس السباحة الطويل غير المخصص للسباحة.',
          'تُستخدم المسابح واللاجونات والشواطئ بما يحفظ سلامة الآخرين ونظافة المكان.',
          'يُمنع إلقاء أي مخلفات في مياه اللاجون أو على الشاطئ.',
          'يُمنع إتلاف الأرصفة المائية أو التعدي على خصوصية الوحدات المطلة على اللاجون.',
        ],
        en: [
          'Wear proper swimwear in the pools. Loose cotton clothing and non-swim long garments are not allowed.',
          'Use pools, lagoons and beaches in a way that keeps other guests safe and the area clean.',
          'Do not throw litter into lagoon water or onto the beach.',
          'Do not damage jetties or intrude on the privacy of lagoon-front units.',
        ],
      },
    },
    {
      id: 'pets',
      title: { ar: 'الحيوانات الأليفة والغرامات', en: 'Pets and fines' },
      bullets: {
        ar: [
          'لا يُسمح باصطحاب حيوان أليف إلا إذا نص عقد الإيجار على ذلك صراحة، مع الإفصاح عنه عند طلب تصريح الدخول واستيفاء اشتراطات التسجيل والتطعيم.',
          'يجب ربط الحيوان في الأماكن العامة وإزالة مخلفاته فوراً، ويُمنع تركه دون رعاية لأكثر من ١٢ ساعة.',
          'يُحظر إشعال الألعاب النارية، وأي نشاط خطر أو حريق قد يضر بالأشخاص أو الممتلكات.',
          'يلتزم المستأجر بسداد أي غرامة تفرضها إدارة الجونة بسبب مخالفة صدرت منه أو من مرافقيه.',
          'مخالفة قواعد الجونة قد تستوجب أيضاً الغرامة التعاقدية المنصوص عليها في عقد الإيجار، دون الإخلال بأي تعويض إضافي.',
        ],
        en: [
          'Pets are allowed only if the rental contract expressly permits them, and they must be declared when requesting an entry permit, with registration and vaccination completed.',
          'Keep pets leashed in public areas, clean up after them immediately, and do not leave a pet unattended for more than 12 hours.',
          'Fireworks and any hazardous activity or fire that could harm people or property are prohibited.',
          'The tenant must pay any fine imposed by El Gouna management for a violation by the tenant or companions.',
          'A breach of El Gouna rules may also trigger the contractual fine stated in the rental agreement, without prejudice to any further damages.',
        ],
      },
    },
  ] satisfies RulesSection[],
};
