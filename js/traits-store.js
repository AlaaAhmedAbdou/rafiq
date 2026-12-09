/* رفيق — السمات والموضوعات (البيانات).
   مكتبة السمات لكل مرحلة عمرية (٦ مراحل × ٥ محاور)، وكل سمة معاها مظاهر تحقق.
   المحتوى مكتوب من عندنا بالكامل. المكتبة عامة، وعلامات كل ولد في مفتاحه لوحده (rafiq.traits.<id>.v1). */
(function (root) {
  "use strict";

  var KEY = "rafiq.traits.v1";
  var KID_PREFIX = "rafiq.traits.";
  var VERSION = 1;

  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  var AXES = [{"id": "im", "name": "إيماني"}, {"id": "sl", "name": "سلوكي"}, {"id": "aq", "name": "عقلي"}, {"id": "us", "name": "أسري"}, {"id": "sd", "name": "إدارة الذات"}];
  var STATES = { learned: "اتعلمت", training: "تحت التدريب", fresh: "لسه" };

  /* ---------- المحتوى الأساسي ---------- */
  function defaultStages() {
    return [
      { id: "s1", label: "أقل من ٣ سنين", short: "أقل من ٣", min: 0, max: 35, axes: [
        { id: "im", traits: [
          { id: "s1-im-1", name: "يسمّي الله قبل الأكل", signs: ["يسمع «بسم الله» من الكبير ويقلّدها", "يقولها لوحده في أغلب الوجبات", "يفتكرها لو نسي بعد أول لقمة"] },
          { id: "s1-im-2", name: "يسكت شوية لما يسمع القرآن أو الأذان", signs: ["يبص للمصدر ويسيب اللعب لحظة", "يقلّد حركة السجود جنب الكبير", "يفرح ويشاور لما يسمع الأذان"] },
        ] },
        { id: "sl", traits: [
          { id: "s1-sl-1", name: "يقول «شكرًا» و«لو سمحت»", signs: ["يرددها بعد ما الكبير يقولها", "يقولها لوحده لما يطلب حاجة", "يستخدمها مع الأطفال كمان مش الكبار بس"] },
          { id: "s1-sl-2", name: "يلعب مع غيره من غير ضرب", signs: ["يشارك اللعبة لو حد طلبها", "يبعد إيده لما يتقاله «بلاش تضرب»", "يبكي ويعود يلعب تاني بدل ما يضرب"] },
          { id: "s1-sl-3", name: "ينتظر دوره بمساعدة", signs: ["يستنى شوية في الطابور وهو ماسك إيد الكبير", "يستنى لما يتقاله «دورك بعد شوية»", "يفرح لما يجي دوره"] },
        ] },
        { id: "aq", traits: [
          { id: "s1-aq-1", name: "يطابق الشكل الصح", signs: ["يحط المربع في المربع والدائرة في الدائرة", "يعرف ٣ ألوان على الأقل ويسميهم", "يجمع لعبة من ٢-٣ قطع بسيطة"] },
          { id: "s1-aq-2", name: "يتبع خطوتين ورا بعض", signs: ["«هات الكورة وحطها في السلة» وينفّذ الاتنين", "يفتكر مكان اللعبة اللي شافها امبارح", "يقلّد حركة من غير ما تتكرر له كتير"] },
          { id: "s1-aq-3", name: "يتكلم بجملة من كلمتين", signs: ["يقول «عايز ماية»", "يسمّي ٣ حاجات في البيت", "يشاور على اللي عايزه بدل ما يصرخ"] },
        ] },
        { id: "us", traits: [
          { id: "s1-us-1", name: "ينادي ماما وبابا ويبصلهم", signs: ["ينادي بالاسم ويبص في العين", "يفرح لما حد في البيت يرجع", "يطلب الحضن لوحده"] },
          { id: "s1-us-2", name: "يشارك في ترتيب لعبه مع الكبير", signs: ["يحط اللعبة في الصندوق لما يتقاله", "يعمل كده مع الكبير مش لوحده", "يفتكر مكان اللعبة المرة الجاية"] },
        ] },
        { id: "sd", traits: [
          { id: "s1-sd-1", name: "ياكل لوحده", signs: ["يمسك المعلقة ويوصل لبقّه", "ياكل جزء من الأكل لوحده", "يقلّ الأكل اللي على الأرض"] },
          { id: "s1-sd-2", name: "ينام في ميعاد شبه ثابت", signs: ["ينام في نفس الساعة أغلب الأيام", "يهدى لما يقرب ميعاد النوم", "يصحى في ميعاد شبه ثابت"] },
        ] },
      ] },
      { id: "s2", label: "من ٣ لـ ٥ سنين", short: "٣-٥", min: 36, max: 71, axes: [
        { id: "im", traits: [
          { id: "s2-im-1", name: "يقول «الحمد لله» في مواضعها", signs: ["بعد العطس", "بعد الأكل", "لما يشوف حاجة حلوة"] },
          { id: "s2-im-2", name: "يعرف إن ربنا خلقنا ويحكيها بكلامه", signs: ["يقول «ربنا خلق السما والأرض»", "يسأل «مين خلق كذا؟» ويسمع الإجابة", "يقلّد الصلاة جنب الأب ويقف في المكان الصح"] },
        ] },
        { id: "sl", traits: [
          { id: "s2-sl-1", name: "يقول «آسف» لما يغلط", signs: ["يقولها من نفسه لو خبّط حد", "يبص لللي زعّلته", "يعمل حاجة تصالح بدل ما يهرب"] },
          { id: "s2-sl-2", name: "يشارك لعبه", signs: ["يدّي لعبة لصاحبه لو طلب", "يلعب دوره في لعبة جماعية", "يفرح لما غيره يلعب بحاجته"] },
          { id: "s2-sl-3", name: "يسمع الكلمة الأولى أغلب الوقت", signs: ["يعمل اللي اتقاله من أول مرة في أغلب الأوقات", "يسأل «ليه؟» بدل ما يرفض على طول", "يبطّل الحاجة اللي اتقاله بلاش منها"] },
          { id: "s2-sl-4", name: "يستأذن قبل ما ياخد حاجة مش بتاعته", signs: ["يسأل قبل ما ياخد لعبة غيره", "يسأل قبل ما يفتح دولاب حد", "يستنى الرد قبل ما يتحرك"] },
        ] },
        { id: "aq", traits: [
          { id: "s2-aq-1", name: "يعدّ لـ ١٠", signs: ["يعدّ الأشياء بإيده", "يعرف «أكتر» و«أقل»", "يجمع ٣ حاجات ويزود واحدة"] },
          { id: "s2-aq-2", name: "يعرف الأشكال الأساسية", signs: ["يسمّي المربع والدائرة والمثلث", "يلاقي شكل زي التاني", "يرسم دايرتين ومربع"] },
          { id: "s2-aq-3", name: "يحكي حكاية من ٣ جمل", signs: ["يحكي «رحت فين وعملت إيه»", "يفتكر ترتيب الحكاية", "يجاوب سؤال «بعدين إيه؟»"] },
        ] },
        { id: "us", traits: [
          { id: "s2-us-1", name: "يسلّم على الكبار ويسأل عنهم", signs: ["يسلّم لوحده من غير تذكير", "يسأل «فين جدي؟»", "يفتكر اسم القريب"] },
          { id: "s2-us-2", name: "يساعد في حاجة بسيطة في البيت", signs: ["يحط الأكواب على السفرة", "يرمي حاجة في سلة الزبالة لما يتقاله", "يفرح لما يساعد"] },
        ] },
        { id: "sd", traits: [
          { id: "s2-sd-1", name: "يلبس حذاءه لوحده", signs: ["يلبس الحذاء من غير مساعدة أغلب الوقت", "يعرف إيده اليمين من الشمال في الحذاء", "يرجع الحذاء لمكانه"] },
          { id: "s2-sd-2", name: "يروح الحمام لوحده", signs: ["يقول لو محتاج بدل ما يعملها على نفسه", "يعملها لوحده في أغلب الأوقات", "يغسل إيده بعدها"] },
        ] },
      ] },
      { id: "s3", label: "من ٦ لـ ٨ سنين", short: "٦-٨", min: 72, max: 107, axes: [
        { id: "im", traits: [
          { id: "s3-im-1", name: "يتوضأ ويصلي مع تذكير بسيط", signs: ["يتوضأ لوحده بخطوات صح", "يصلي لما يتقاله مرة واحدة", "يفتكر عدد الركعات"] },
          { id: "s3-im-2", name: "يحفظ سور قصيرة ويقرأها", signs: ["يقرأ سورة قصيرة من غير ما حد يمليها", "يحفظ سورة جديدة في أسبوعين", "يقرأ في وقت ثابت من يومه"] },
        ] },
        { id: "sl", traits: [
          { id: "s3-sl-1", name: "يقول الصدق حتى لو غلط", signs: ["يعترف لما يكسر حاجة", "يقول الحقيقة من أول مرة", "ما يزوّدش في الحكاية عشان يبان أحسن"] },
          { id: "s3-sl-2", name: "يستأذن قبل ما ياخد حاجة", signs: ["يسأل قبل ما ياخد فلوس أو حاجة من حد", "يستنى الرد", "يرجّع الحاجة بعد ما يخلصها"] },
          { id: "s3-sl-3", name: "يعتذر من غير ما حد يجبره", signs: ["يرجع يعتذر لوحده بعد ما يهدى", "يصلّح اللي عمله", "ما يكرّرش نفس الغلط في نفس اليوم"] },
          { id: "s3-sl-4", name: "يحافظ على أدب الكلام", signs: ["ما يرفعش صوته على الكبار", "ما يسخرش من حد", "يرد بأدب لو اتضايق"] },
        ] },
        { id: "aq", traits: [
          { id: "s3-aq-1", name: "يقرأ جملة ويحكي معناها", signs: ["يقرأ جملة كاملة بسرعة معقولة", "يحكيها بكلامه", "يجاوب سؤال عن اللي قرأه"] },
          { id: "s3-aq-2", name: "يحسب جمع وطرح بسيط في دماغه", signs: ["يجمع رقمين لـ ٢٠ من غير ورق", "يعرف فكة الباقي", "يحسب عدد الحاجات بسرعة"] },
          { id: "s3-aq-3", name: "يخلّص واجب قبل ما يلعب", signs: ["يبدأ الواجب من نفسه", "يخلّصه في وقت معقول", "يراجع وراه قبل ما يقفله"] },
        ] },
        { id: "us", traits: [
          { id: "s3-us-1", name: "يشارك في شغل البيت بانتظام", signs: ["عنده مهمة ثابتة كل يوم", "يعملها من غير تذكير", "يعملها كويس"] },
          { id: "s3-us-2", name: "يراعي إخوته وخصوصيتهم", signs: ["يستأذن قبل ما يدخل أوضتهم", "ما ياخدش حاجتهم", "يلعب مع الأصغر برفق"] },
        ] },
        { id: "sd", traits: [
          { id: "s3-sd-1", name: "يجهّز شنطته لوحده", signs: ["يراجع جدوله ويحط الكتب", "يفتكر الأدوات المطلوبة", "يجهّزها قبل النوم"] },
          { id: "s3-sd-2", name: "يتحكم في وقت الشاشة بالاتفاق", signs: ["يعرف المدة المتفق عليها", "يقفل لوحده لما تخلص", "ما يزنّش عشان يزوّد"] },
        ] },
      ] },
      { id: "s4", label: "من ٩ لـ ١١ سنة", short: "٩-١١", min: 108, max: 143, axes: [
        { id: "im", traits: [
          { id: "s4-im-1", name: "يصلي الخمس في وقتها", signs: ["يصلي في وقتها أغلب الأيام", "يفتكر الصلاة من غير تذكير", "ما يفوّتش صلاة عمدًا"] },
          { id: "s4-im-2", name: "يحفظ أذكار الصباح والمساء", signs: ["يقولها في وقتها", "حفظ جزء منها على الأقل", "يفتكرها لوحده من غير ما حد يفكّره"] },
        ] },
        { id: "sl", traits: [
          { id: "s4-sl-1", name: "يقول «لأ» لما حد يطلب منه حاجة غلط", signs: ["يرفض بهدوء", "ما يخافش من كلام الناس", "يقول لأهله لو حصل موقف غريب"] },
          { id: "s4-sl-2", name: "يتعامل مع الغضب من غير سب", signs: ["يسيب المكان لما يغضب", "يتنفس ويستنى شوية", "ما يسبش ولا يخبّط"] },
          { id: "s4-sl-3", name: "يساعد من غير ما حد يطلب", signs: ["يشوف حاجة محتاجة فيساعد", "يساعد حد أصغر منه", "ما يستنّاش شكر"] },
        ] },
        { id: "aq", traits: [
          { id: "s4-aq-1", name: "يخطّط لمشروع صغير ويكمّله", signs: ["يختار حاجة يحبها", "يقسّمها خطوات", "يخلصها في الميعاد اللي حدده"] },
          { id: "s4-aq-2", name: "يقرأ كتاب ويحكي عنه", signs: ["يقرأ صفحات كل يوم", "يحكي الفكرة الأساسية", "يجاوب أسئلة عن اللي قرأه"] },
          { id: "s4-aq-3", name: "يستخدم البحث بأمان", signs: ["يسأل السؤال الصح", "يفتح أكتر من مصدر", "يسأل الكبير لو شاف حاجة مريبة"] },
        ] },
        { id: "us", traits: [
          { id: "s4-us-1", name: "يخدم في البيت من غير تذكير", signs: ["يشوف شغل ويعمله", "يعمله كويس من أول مرة", "يفتكر مهامه الثابتة"] },
          { id: "s4-us-2", name: "يسأل عن أحوال الأقارب", signs: ["يفتكر يسأل عن الجد والخال", "يفتكر مناسباتهم", "يفرح لما يزورهم"] },
        ] },
        { id: "sd", traits: [
          { id: "s4-sd-1", name: "يدير مصروفه لمدة أسبوع", signs: ["يكتب اللي صرفه", "يوفّر جزء", "ما يصرفش كله في يوم"] },
          { id: "s4-sd-2", name: "يذاكر بدون مراقبة", signs: ["يبدأ في الميعاد", "يخلص الجزء اللي عليه", "يسأل لو مش فاهم بدل ما يسيب"] },
        ] },
      ] },
      { id: "s5", label: "من ١٢ لـ ١٤ سنة", short: "١٢-١٤", min: 144, max: 179, axes: [
        { id: "im", traits: [
          { id: "s5-im-1", name: "يحافظ على الصلاة من غير تذكير", signs: ["يصلي الخمس في وقتها", "يقوم للفجر لوحده", "يصلّي في مكانه حتى لو بره البيت"] },
          { id: "s5-im-2", name: "يقرأ ورد يومي", signs: ["يقرأ صفحة كل يوم", "يحافظ على الوقت", "يسأل عن معنى ما يقرأه"] },
        ] },
        { id: "sl", traits: [
          { id: "s5-sl-1", name: "أمين في السر والعلن", signs: ["يعمل الصح لو محدش شايفه", "ما ياخدش حاجة مش بتاعته", "يرجّع الحق لأصحابه"] },
          { id: "s5-sl-2", name: "يتحمّل نتيجة غلطه", signs: ["يعترف من غير لف ودوران", "يصلّح اللي قدر عليه", "ما يرميش الغلط على حد"] },
          { id: "s5-sl-3", name: "يختار أصحابه بوعي", signs: ["يعرف مين بيشجّعه على الخير", "يبعد عن اللي بيجرّه لحاجة غلط", "يحافظ على حدود في الكلام والتصرفات"] },
          { id: "s5-sl-4", name: "يتعامل مع الضغط من غير كذب", signs: ["يقول «أنا متضايق» بدل ما يختلق أعذار", "يطلب مساعدة", "يهدى قبل ما يتكلم"] },
        ] },
        { id: "aq", traits: [
          { id: "s5-aq-1", name: "يبحث ويقارن مصادر", signs: ["يجيب المعلومة من أكتر من مكان", "يشوف مين كاتب المعلومة", "يفرّق بين رأي وحقيقة"] },
          { id: "s5-aq-2", name: "يكتب فقرة برأيه", signs: ["يكتب ٥-٦ جمل مترابطة", "يقول رأيه ويبرره", "يسمع رأي مختلف من غير عصبية"] },
          { id: "s5-aq-3", name: "يحل مشكلة بخطوات", signs: ["يكتب المشكلة", "يقترح حلّين", "يجرّب واحد ويشوف النتيجة"] },
        ] },
        { id: "us", traits: [
          { id: "s5-us-1", name: "يشارك في قرار عائلي", signs: ["يقول رأيه بهدوء", "يسمع رأي غيره", "يقبل القرار النهائي"] },
          { id: "s5-us-2", name: "يراعي الأصغر منه", signs: ["يساعدهم في المذاكرة أو اللعب", "ما يستفزّهمش", "يبقى قدوة في الكلام"] },
        ] },
        { id: "sd", traits: [
          { id: "s5-sd-1", name: "يضع جدول أسبوعي وينفّذه", signs: ["يكتب مواعيده", "ينفّذ أغلب الجدول", "يعدّله لو اتغيّرت الظروف"] },
          { id: "s5-sd-2", name: "يتحكم في الشاشة بنفسه", signs: ["يحدد وقت ويلتزم بيه", "يقفل قبل النوم", "يستبدل وقت الشاشة بحاجة مفيدة"] },
        ] },
      ] },
      { id: "s6", label: "من ١٥ لـ ١٦ سنة", short: "١٥-١٦", min: 180, max: 203, axes: [
        { id: "im", traits: [
          { id: "s6-im-1", name: "يلتزم بالسنن باختياره", signs: ["يصلي السنن الرواتب", "يصوم تطوّع", "يقرأ في كتب العلم البسيطة"] },
          { id: "s6-im-2", name: "يعرف يتعامل مع الشبهات", signs: ["يسأل أهل العلم بدل ما ياخد كلام من النت", "يفرّق بين رأي وفتوى", "ما يتكلمش في حاجة مش فاهمها"] },
        ] },
        { id: "sl", traits: [
          { id: "s6-sl-1", name: "يتحمّل مسؤولية تصرفاته كاملة", signs: ["يتحمّل نتائج قراراته", "يعتذر لوحده", "ما يستنّاش حد يجري وراه"] },
          { id: "s6-sl-2", name: "يخدم في مجتمعه", signs: ["يشارك في عمل تطوعي", "يساعد في البيت من غير ما يتقاله", "يحترم الناس في الشارع والمواصلات"] },
          { id: "s6-sl-3", name: "يحترم اللي بيختلف معاه", signs: ["يسمع للرأي التاني", "ما يسخرش من حد", "يناقش بالدليل"] },
        ] },
        { id: "aq", traits: [
          { id: "s6-aq-1", name: "يخطط لمستقبله", signs: ["يحدد هدف دراسي أو مهني", "يعرف الخطوات", "يشتغل على مهارة تنفعه"] },
          { id: "s6-aq-2", name: "يتعلم مهارة ويكمّلها", signs: ["يبدأ مهارة (لغة، حرفة، برمجة)", "يلتزم بالتدريب", "يوصل لمستوى يعرضه"] },
          { id: "s6-aq-3", name: "يدير مشروع أو عمل صغير", signs: ["يحسب التكلفة والربح", "يلتزم بمواعيده", "يتعامل مع الناس بأمانة"] },
        ] },
        { id: "us", traits: [
          { id: "s6-us-1", name: "يساعد في مسؤولية البيت", signs: ["عنده مسؤولية ثابتة", "يعملها من غير متابعة", "يشارك في القرارات اللي تخصه"] },
          { id: "s6-us-2", name: "يستشير أهله في قراراته الكبيرة", signs: ["يسأل قبل ما يقرر حاجة مهمة", "يسمع ويوازن", "يخبرهم قبل ما يعمل الحاجة"] },
        ] },
        { id: "sd", traits: [
          { id: "s6-sd-1", name: "يدير وقته وفلوسه", signs: ["يخطط مصروفه الشهري", "يوفّر لهدف", "ما يقعش في ديون"] },
          { id: "s6-sd-2", name: "يحافظ على روتين صحي", signs: ["ينام في ميعاد", "يتحرك كل يوم", "ياكل أكلة متوازنة"] },
        ] },
      ] },
    ];
  }
  /* ---------- قراءة وكتابة المكتبة ---------- */
  function normSigns(v) {
    return (Array.isArray(v) ? v : []).map(function (x) { return clean(x, 160); }).filter(Boolean).slice(0, 8);
  }
  function normTrait(t) {
    if (!t || typeof t !== "object") return null;
    var name = clean(t.name, 80);
    if (!name) return null;
    return {
      id: typeof t.id === "string" && t.id ? t.id.slice(0, 40) : newId("t"),
      name: name,
      signs: normSigns(t.signs)
    };
  }
  function normAxis(a) {
    if (!a || typeof a !== "object") return null;
    var id = AXES.some(function (x) { return x.id === a.id; }) ? a.id : "sl";
    return { id: id, traits: (Array.isArray(a.traits) ? a.traits : []).map(normTrait).filter(Boolean).slice(0, 40) };
  }
  function normStage(s) {
    if (!s || typeof s !== "object") return null;
    var label = clean(s.label, 40);
    if (!label) return null;
    return {
      id: typeof s.id === "string" && s.id ? s.id.slice(0, 20) : newId("s"),
      label: label,
      short: clean(s.short, 20) || label,
      min: Number(s.min) || 0,
      max: Number(s.max) || 0,
      axes: (Array.isArray(s.axes) ? s.axes : []).map(normAxis).filter(Boolean)
    };
  }
  function readLib() {
    var doc = null;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object" || !Array.isArray(doc.stages) || !doc.stages.length) {
      return { version: VERSION, stages: defaultStages() };
    }
    var stages = doc.stages.map(normStage).filter(Boolean);
    if (!stages.length) stages = defaultStages();
    return { version: VERSION, stages: stages };
  }
  function saveLib(lib) {
    lib.version = VERSION;
    try { localStorage.setItem(KEY, JSON.stringify(lib)); return true; }
    catch (e) { return false; }
  }
  function seedIfEmpty() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (raw) return false;
    return saveLib({ version: VERSION, stages: defaultStages() });
  }
  function stages() { return readLib().stages; }
  function stageById(id) {
    var list = stages();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[0] || null;
  }
  function axisName(id) {
    for (var i = 0; i < AXES.length; i++) if (AXES[i].id === id) return AXES[i].name;
    return "";
  }
  function traitById(stageId, traitId) {
    var st = stageById(stageId);
    if (!st) return null;
    for (var i = 0; i < st.axes.length; i++) {
      for (var j = 0; j < st.axes[i].traits.length; j++) {
        if (st.axes[i].traits[j].id === traitId) return { axisId: st.axes[i].id, trait: st.axes[i].traits[j] };
      }
    }
    return null;
  }

  /* ---------- تعديل المحتوى ---------- */
  function addTrait(stageId, axisId, name, signs) {
    var t = normTrait({ name: name, signs: signs });
    if (!t) return null;
    var lib = readLib();
    var st = null;
    lib.stages.forEach(function (s) { if (s.id === stageId) st = s; });
    if (!st) return null;
    var ax = null;
    st.axes.forEach(function (a) { if (a.id === axisId) ax = a; });
    if (!ax) { ax = { id: axisId, traits: [] }; st.axes.push(ax); }
    ax.traits.push(t);
    if (!saveLib(lib)) return null;
    return t;
  }
  function updateTrait(stageId, axisId, traitId, patch) {
    var lib = readLib();
    var out = null;
    lib.stages.forEach(function (s) {
      if (s.id !== stageId) return;
      s.axes.forEach(function (a) {
        if (a.id !== axisId) return;
        a.traits = a.traits.map(function (t) {
          if (t.id !== traitId) return t;
          var merged = normTrait(Object.assign({}, t, patch || {}, { id: traitId }));
          if (merged) out = merged;
          return merged || t;
        });
      });
    });
    if (!out) return null;
    saveLib(lib);
    return out;
  }
  function removeTrait(stageId, axisId, traitId) {
    var lib = readLib();
    var gone = null, at = -1;
    lib.stages.forEach(function (s) {
      if (s.id !== stageId) return;
      s.axes.forEach(function (a) {
        if (a.id !== axisId) return;
        var i = a.traits.findIndex(function (t) { return t.id === traitId; });
        if (i >= 0) { gone = a.traits[i]; at = i; a.traits.splice(i, 1); }
      });
    });
    if (!gone) return null;
    saveLib(lib);
    return { trait: gone, stageId: stageId, axisId: axisId, index: at };
  }
  function restoreTrait(stageId, axisId, trait, index) {
    var t = normTrait(trait);
    if (!t) return null;
    var lib = readLib();
    lib.stages.forEach(function (s) {
      if (s.id !== stageId) return;
      var ax = null;
      s.axes.forEach(function (a) { if (a.id === axisId) ax = a; });
      if (!ax) { ax = { id: axisId, traits: [] }; s.axes.push(ax); }
      var i = Math.max(0, Math.min(Number(index) || 0, ax.traits.length));
      ax.traits.splice(i, 0, t);
    });
    saveLib(lib);
    return t;
  }
  function restoreDefaults() {
    var lib = readLib();
    var added = 0;
    defaultStages().forEach(function (ds) {
      var st = null;
      lib.stages.forEach(function (s) { if (s.id === ds.id) st = s; });
      if (!st) { lib.stages.push(ds); added++; return; }
      ds.axes.forEach(function (da) {
        var ax = null;
        st.axes.forEach(function (a) { if (a.id === da.id) ax = a; });
        if (!ax) { st.axes.push(da); added += da.traits.length; return; }
        da.traits.forEach(function (dt) {
          var has = ax.traits.some(function (t) { return t.id === dt.id; });
          if (!has) { ax.traits.push(dt); added++; }
        });
      });
    });
    if (added) saveLib(lib);
    return added;
  }

  /* ---------- علامات الولد ---------- */
  function kidKey(kidId) { return KID_PREFIX + String(kidId || "").slice(0, 40) + ".v1"; }
  function kidRead(kidId) {
    var doc = null;
    try {
      var raw = localStorage.getItem(kidKey(kidId));
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = {};
    return {
      version: VERSION,
      birth: /^\d{4}-\d{2}-\d{2}$/.test(String(doc.birth || "")) ? String(doc.birth) : "",
      stageMode: doc.stageMode === "manual" ? "manual" : "auto",
      stage: typeof doc.stage === "string" && doc.stage ? doc.stage : "s1",
      marks: doc.marks && typeof doc.marks === "object" ? doc.marks : {}
    };
  }
  function kidWrite(kidId, doc) {
    doc.version = VERSION;
    try { localStorage.setItem(kidKey(kidId), JSON.stringify(doc)); return true; }
    catch (e) { return false; }
  }
  function monthsSince(birthKey, today) {
    var b = String(birthKey || "").split("-");
    if (b.length !== 3) return null;
    var d = today instanceof Date ? today : new Date();
    var months = (d.getFullYear() - Number(b[0])) * 12 + (d.getMonth() + 1 - Number(b[1]));
    if (d.getDate() < Number(b[2])) months--;
    return months < 0 ? 0 : months;
  }
  function stageFromBirth(birthKey, today) {
    var m = monthsSince(birthKey, today);
    if (m === null) return null;
    var list = stages();
    for (var i = 0; i < list.length; i++) {
      if (m >= list[i].min && m <= list[i].max) return list[i].id;
    }
    return m < list[0].min ? list[0].id : list[list.length - 1].id;
  }
  function stageFor(kidId, today) {
    var doc = kidRead(kidId);
    if (doc.stageMode === "auto" && doc.birth) {
      var auto = stageFromBirth(doc.birth, today);
      if (auto) return { id: auto, auto: true, months: monthsSince(doc.birth, today) };
    }
    return { id: doc.stage, auto: false, months: doc.birth ? monthsSince(doc.birth, today) : null };
  }
  function setBirth(kidId, key) {
    var doc = kidRead(kidId);
    doc.birth = /^\d{4}-\d{2}-\d{2}$/.test(String(key || "")) ? String(key) : "";
    if (doc.birth && doc.stageMode !== "manual") doc.stageMode = "auto";
    kidWrite(kidId, doc);
    return doc;
  }
  function setStageChoice(kidId, stageId) {
    var doc = kidRead(kidId);
    if (!stageId) { doc.stageMode = "auto"; kidWrite(kidId, doc); return doc; }
    doc.stageMode = "manual";
    doc.stage = String(stageId).slice(0, 20);
    kidWrite(kidId, doc);
    return doc;
  }
  function marksOf(kidId) { return kidRead(kidId).marks; }
  function mark(kidId, traitId, state) {
    var doc = kidRead(kidId);
    if (!state) delete doc.marks[traitId];
    else doc.marks[traitId] = state;
    kidWrite(kidId, doc);
    return doc.marks;
  }
  function stats(kidId, today) {
    var st = stageById(stageFor(kidId, today).id);
    var marks = marksOf(kidId);
    var out = { stageId: st ? st.id : "", stageLabel: st ? st.label : "", axes: [], total: 0, learned: 0, training: 0, fresh: 0, pct: 0 };
    if (!st) return out;
    st.axes.forEach(function (a) {
      var row = { id: a.id, name: axisName(a.id), total: a.traits.length, learned: 0, training: 0, fresh: 0, pct: 0 };
      a.traits.forEach(function (t) {
        var m = marks[t.id];
        if (m === "learned") row.learned++;
        else if (m === "training") row.training++;
        else row.fresh++;
      });
      row.pct = row.total ? Math.round((row.learned / row.total) * 100) : 0;
      out.axes.push(row);
      out.total += row.total;
      out.learned += row.learned;
      out.training += row.training;
      out.fresh += row.fresh;
    });
    out.pct = out.total ? Math.round((out.learned / out.total) * 100) : 0;
    return out;
  }

  /* ---------- التصدير والاستيراد (لكل ولد لوحده) ---------- */
  function payload(kidId, kidName) {
    var doc = kidRead(kidId);
    var st = stageFor(kidId, new Date());
    return {
      app: "rafiq",
      kind: "traits",
      part: "traits",
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data: {
        kid: clean(kidName, 40),
        birth: doc.birth,
        stageMode: doc.stageMode,
        stage: st.id,
        marks: doc.marks
      }
    };
  }
  function fileName(kidName) {
    var d = new Date();
    return "rafiq-سمات-" + clean(kidName, 20) + "-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
  }
  function parseImport(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش ملف JSON صالح." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "الملف فاضي أو مش مقروء." };
    if (obj.app !== "rafiq") return { ok: false, error: "الملف ده مش من رفيق." };
    if (obj.part !== "traits") return { ok: false, error: "الملف ده مش ملف سمات." };
    if (Number(obj.version) > VERSION) return { ok: false, error: "الملف من نسخة أحدث من التطبيق." };
    var data = obj.data && typeof obj.data === "object" ? obj.data : {};
    var marks = {};
    Object.keys(data.marks || {}).forEach(function (k) {
      var v = data.marks[k];
      if (v === "learned" || v === "training" || v === "fresh") marks[String(k).slice(0, 40)] = v;
    });
    var birth = /^\d{4}-\d{2}-\d{2}$/.test(String(data.birth || "")) ? String(data.birth) : "";
    var stage = typeof data.stage === "string" && data.stage ? data.stage.slice(0, 20) : "";
    if (!Object.keys(marks).length && !birth && !stage) return { ok: false, error: "الملف مفيهوش أي بيانات." };
    return { ok: true, payload: { birth: birth, stage: stage, stageMode: data.stageMode === "manual" ? "manual" : "auto", marks: marks } };
  }
  function previewImport(p, kidId) {
    var have = marksOf(kidId);
    var add = 0, change = 0;
    Object.keys(p.marks || {}).forEach(function (k) {
      if (!have[k]) add++;
      else if (have[k] !== p.marks[k]) change++;
    });
    return { addMarks: add, changeMarks: change, total: add };
  }
  function applyImport(p, kidId) {
    var doc = kidRead(kidId);
    var add = 0;
    Object.keys(p.marks || {}).forEach(function (k) {
      if (!doc.marks[k]) { doc.marks[k] = p.marks[k]; add++; }
    });
    if (!doc.birth && p.birth) doc.birth = p.birth;
    if (p.stage && doc.stageMode === "auto" && !doc.birth) doc.stage = p.stage;
    kidWrite(kidId, doc);
    return { ok: true, addMarks: add };
  }

  var api = {
    VERSION: VERSION, AXES: AXES, STATES: STATES,
    defaultStages: defaultStages, seedIfEmpty: seedIfEmpty, stages: stages, stageById: stageById, axisName: axisName, traitById: traitById,
    addTrait: addTrait, updateTrait: updateTrait, removeTrait: removeTrait, restoreTrait: restoreTrait, restoreDefaults: restoreDefaults,
    kidRead: kidRead, monthsSince: monthsSince, stageFromBirth: stageFromBirth, stageFor: stageFor, setBirth: setBirth, setStageChoice: setStageChoice,
    marksOf: marksOf, mark: mark, stats: stats,
    payload: payload, fileName: fileName, parseImport: parseImport, previewImport: previewImport, applyImport: applyImport
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqTraits = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
