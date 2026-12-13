/* Content: every state of the presentation, in Arabic and English.
   Source: Lecture 4 (Buses), Computer Organization & Architecture CS317.
   One state = one press of Space. To change wording, edit only this file. */
const BUS = {};

BUS.CHAPTERS = [
  {ar:'الافتتاح', en:'Opening'},
  {ar:'ما هو الناقل؟', en:'What is a bus?'},
  {ar:'ناقل البيانات', en:'Data bus'},
  {ar:'ناقل العناوين', en:'Address bus'},
  {ar:'ناقل التحكم', en:'Control bus'},
  {ar:'كيف يعمل الناقل', en:'How the bus works'},
  {ar:'التركيب النموذجي', en:'Physical structure'},
  {ar:'مشاكل الناقل الفردي', en:'Single-bus problems'},
  {ar:'النواقل المتعددة', en:'Multiple buses'},
  {ar:'أنواع الخطوط', en:'Bus types'},
  {ar:'طريقة التحكيم', en:'Arbitration'},
  {ar:'التزامن', en:'Timing'},
  {ar:'عرض الناقل وأنواع النقل', en:'Width and transfer types'},
  {ar:'الختام', en:'Wrap-up'}
];

/* Presenters. Change names here only. */
BUS.WHO = {
  a:{ar:'إبراهيم زريبة', en:'Ibrahim Zreba'},
  t:{ar:'أحمد التومي', en:'Ahmed Al-Toumi'},
  d:{ar:'محمد دوزان', en:'Mohamed Dozan'},
  all:{ar:'إبراهيم زريبة، أحمد التومي، محمد دوزان', en:'Ibrahim Zreba, Ahmed Al-Toumi, Mohamed Dozan'}
};

BUS.UI = {
  presents:{ar:'يقدّم:', en:'Presenter:'},
  hint:{ar:'مرّر، أو اضغط مفتاح المسافة', en:'Scroll, or press Space'},
  course:{ar:'تنظيم ومعمارية الحاسوب', en:'Computer Organization & Architecture'},
  again:{ar:'أعد من البداية', en:'Start again'},
  langBtn:{ar:'English', en:'عربي'},
  site:{ar:'على الناقل', en:'On the Bus'}
};

BUS.TAGS = {
  cpu:{ar:'المعالج', en:'Processor', lat:'CPU'},
  mem:{ar:'الذاكرة', en:'Memory', lat:'MEMORY'},
  io:{ar:'الإدخال والإخراج', en:'Input / output', lat:'I/O'},
  ctrl:{ar:'ناقل التحكم', en:'Control bus', cls:'ctrl'},
  addr:{ar:'ناقل العناوين', en:'Address bus', cls:'addr'},
  data:{ar:'ناقل البيانات', en:'Data bus', cls:'data'},
  mux:{ar:'خطوط العناوين/البيانات', en:'Address/data lines', lat:'AD7–AD0', cls:'data'},
  clash:{ar:'تداخل', en:'Collision', cls:'clash'},
  arb:{ar:'متحكم الناقل', en:'Bus controller', lat:'ARBITER', cls:'ctrl'},
  master:{ar:'المسيطر', en:'Master', lat:'MASTER', cls:'ctrl'},
  slave:{ar:'الخادم', en:'Slave', lat:'SLAVE'},
  bpbus:{ar:'خطوط الناقل', en:'Bus lines'},
  bpslot:{ar:'منفذ للتوسعة', en:'Expansion slot'},
  bpnew:{ar:'لوحة بديلة', en:'Replacement board'}
};

var W = {
  d:function(s){return '<span class="d">'+s+'</span>';},
  a:function(s){return '<span class="a">'+s+'</span>';},
  c:function(s){return '<span class="c">'+s+'</span>';},
  x:function(s){return '<span class="x">'+s+'</span>';}
};
var busList = function(lang){
  var n = lang==='ar' ? ['ناقل التحكم','ناقل العناوين','ناقل البيانات'] : ['Control lines','Address lines','Data lines'];
  return '<ul class="buses">'+
    '<li style="--c:var(--ctrl-b);--t:var(--ctrl)"><span>'+n[0]+'</span><span class="ltr">Control bus</span></li>'+
    '<li style="--c:var(--addr-b);--t:var(--addr)"><span>'+n[1]+'</span><span class="ltr">Address bus A15-A0</span></li>'+
    '<li style="--c:var(--data-b);--t:var(--data)"><span>'+n[2]+'</span><span class="ltr">Data bus D7-D0</span></li></ul>';
};

/* cam: p = camera position, g = point it looks at. Cameras are named in scene.js (BUS.CAMS). */
BUS.STATES = [
/* 00 Opening ------------------------------------------------------------- */
{ch:0, who:'a', hero:true, cam:'wide', tags:['cpu','mem','io'],
 h:{ar:'ثلاث وحدات.<br><em>كيف تتكلم؟</em>', en:'Three units.<br><em>How do they talk?</em>'},
 p:{ar:'المعالج والذاكرة ووحدات الإدخال والإخراج لا تعمل وحدها. تتبّع بايتًا واحدًا وهو يعبر الخطوط التي تربطها.',
    en:'The processor, memory and I/O units cannot work alone. Follow one byte across the lines that connect them.'}},

/* 01 What is a bus ------------------------------------------------------- */
{ch:1, who:'a', cam:'top', tags:['cpu','mem','io','ctrl','addr','data'],
 h:{ar:'مسار واحد يربط الجميع.', en:'One path connects everything.'},
 p:{ar:'الناقل مسار اتصال يربط جهازين أو أكثر. هو مجموعة من خطوط التوصيل، وكل خط ينقل خانة واحدة: 0 أو 1.',
    en:'A bus is a communication pathway connecting two or more devices. It is a set of lines, and each line carries one bit: 0 or 1.'},
 extra:{ar:busList('ar'), en:busList('en')}},

{ch:1, who:'a', cam:'left', tags:['cpu','mem','io','data'],
 h:{ar:'ما يرسله جهاز يصل الجميع.', en:'What one device sends reaches all.'},
 p:{ar:'الناقل وسيلة نقل مشتركة. الإشارة التي يرسلها أي جهاز متاحة للاستقبال عند كل الأجهزة المرتبطة به.',
    en:'A bus is a shared transmission medium. A signal sent by any device can be received by every device attached to it.'},
 extra:'<div class="wire">CPU ▸ '+W.d('1011 0010')+' ▸ MEM, I/O</div>'},

{ch:1, who:'a', cam:'clash', tags:['mem','io','clash'],
 h:{ar:'جهازان معًا؟ تتشوّه الإشارة.', en:'Two at once? The signal garbles.'},
 p:{ar:'لو أرسل جهازان خلال الفترة الزمنية نفسها تتداخل إشارتاهما وتصبح مشوهة.',
    en:'If two devices transmit during the same period, their signals overlap and become garbled.'},
 extra:{ar:'<div class="wire bad">MEM ▸ 1011 0010 ✕ 0110 1101 ◂ I/O</div><p class="rule">في أي لحظة، جهاز واحد فقط يرسل بنجاح.</p>',
        en:'<div class="wire bad">MEM ▸ 1011 0010 ✕ 0110 1101 ◂ I/O</div><p class="rule">At any moment, only one device can transmit successfully.</p>'}},

/* 02 Data bus ------------------------------------------------------------ */
{ch:2, who:'a', cam:'data', tags:['cpu','mem','data'],
 h:{ar:'ثماني خانات تعبر معًا.', en:'Eight bits cross together.'},
 p:{ar:'خطوط البيانات توفر المسار لانتقال البيانات بين وحدات النظام. كل خط يحمل خانة واحدة فقط.',
    en:'The data lines provide the path for moving data between system modules. Each line carries only one bit.'},
 extra:'<div class="wire">MEM ▸ '+W.d('1011 0010')+' ▸ CPU</div>'},

{ch:2, who:'a', cam:'panel', panel:true, tags:[],
 h:{ar:'عدد الخطوط هو عرض الناقل.', en:'The number of lines is the bus width.'},
 p:{ar:'عدد الخطوط يحدد عدد الخانات التي تُنقل بالتوازي في كل مرة: 8 أو 16 أو 32 أو 64 أو 128. وعرض الناقل مقياس أساسي لكفاءة النظام.',
    en:'The number of lines sets how many bits move in parallel at a time: 8, 16, 32, 64 or 128. Bus width is a key measure of system performance.'}},

{ch:2, who:'a', cam:'panel', panel:true, tags:[],
 h:{ar:'ناقل أضيق من التعليمة؟ رحلتان.', en:'Bus narrower than the instruction? Two trips.'},
 p:{ar:'إذا كان عرض ناقل البيانات 32 خانة والتعليمة طولها 64 خانة، يتواصل المعالج مع الذاكرة مرتين في كل دورة تعليمة.',
    en:'If the data bus is 32 bits wide and an instruction is 64 bits long, the processor must access memory twice during each instruction cycle.'}},

/* 03 Address bus --------------------------------------------------------- */
{ch:3, who:'a', cam:'addr', tags:['cpu','mem','addr'],
 h:{ar:'أولًا: أين؟', en:'First: where?'},
 p:{ar:'ناقل العناوين يحدد مصدر أو مستقبل البيانات الموجودة على ناقل البيانات. لقراءة كلمة من الذاكرة، يضع المعالج عنوانها على خطوط العناوين.',
    en:'The address bus designates the source or destination of the data on the data bus. To read a word from memory, the processor puts its address on the address lines.'},
 extra:'<div class="wire">CPU ▸ '+W.a('2A40')+' ▸ MEM</div>'},

{ch:3, who:'a', cam:'panel', panel:true, tags:[],
 h:{ar:'16 خطًّا تصل إلى 64K.', en:'16 lines reach 64K.'},
 p:{ar:'عرض ناقل العناوين يحدد أقصى سعة ممكنة للذاكرة. المعالج 8080 له 16 خط عنوان، فيصل إلى 2¹⁶ موقعًا.',
    en:'The width of the address bus sets the maximum possible memory capacity. The 8080 processor has 16 address lines, so it can reach 2¹⁶ locations.'}},

/* 04 Control bus --------------------------------------------------------- */
{ch:4, who:'a', cam:'ctrl', tags:['cpu','mem','io','ctrl'],
 h:{ar:'من يستعمل الخطوط، ولأي غرض؟', en:'Who uses the lines, and what for?'},
 p:{ar:'خطوط البيانات والعناوين مشتركة بين كل الوحدات. خطوط التحكم تسيطر على الوصول إليها وعلى استخدامها.',
    en:'Data and address lines are shared by all modules. The control lines govern access to them and how they are used.'}},

{ch:4, who:'a', cam:'panel', panel:true, tags:[],
 h:{ar:'أربع إشارات للقراءة والكتابة.', en:'Four signals for reading and writing.'},
 p:{ar:'كل عملية نقل تبدأ بإشارة تحكم تحدد نوعها. عمليتنا تحتاج واحدة منها: قراءة من الذاكرة.',
    en:'Every transfer starts with a control signal that names its type. Our operation needs one of them: memory read.'}},

{ch:4, who:'a', cam:'panel', panel:true, tags:[],
 h:{ar:'وسبع إشارات تنظّم الدور والوقت.', en:'Seven more manage turns and time.'},
 p:{ar:'بعضها يطلب الانتباه، وبعضها يوزّع حق استخدام الناقل، وبعضها يضبط التوقيت.',
    en:'Some ask for attention, some hand out the right to use the bus, and some keep time.'}},

/* 05 How the bus works --------------------------------------------------- */
{ch:5, who:'t', cam:'send', tags:['cpu','mem','io'],
 h:{ar:'للإرسال: خطوتان.', en:'To send: two steps.'},
 p:{ar:'وحدة تريد إرسال بيانات إلى أخرى؟ أولًا تحصل على حق استخدام الناقل، ثم تنقل البيانات على متنه.',
    en:'A module that wants to send data to another must first obtain the use of the bus, then transfer the data over it.'},
 extra:'<div class="wire">I/O ▸ '+W.c('BUS REQ')+' ◂ '+W.c('GRANT')+' ▸ '+W.d('0110 1101')+' ▸ MEM</div>'},

{ch:5, who:'t', cam:'left', tags:['cpu','mem'],
 h:{ar:'للطلب: ثلاث خطوات.', en:'To request: three steps.'},
 p:{ar:'تحصل الوحدة على الناقل، ثم ترسل الطلب عبر خطوط التحكم والعناوين، ثم تنتظر الوحدة الثانية لترسل البيانات.',
    en:'The module obtains the bus, sends its request over the control and address lines, then waits for the other module to send the data.'},
 extra:'<div class="wire">CPU ▸ '+W.c('BUS REQ')+' ◂ '+W.c('GRANT')+'<br>CPU ▸ '+W.a('2A40')+' + '+W.c('MEM READ')+' ▸ MEM<br>CPU ◂ '+W.d('1011 0010')+' ◂ MEM</div>'},

/* 06 Physical structure -------------------------------------------------- */
{ch:6, who:'t', cam:'bp1', tags:['bpbus','bpslot'],
 h:{ar:'في الواقع: لوحات في منافذ.', en:'In practice: boards in slots.'},
 p:{ar:'الناقل موصّلات تمتد على لوحة، وعلى طولها منافذ تدعم اللوحات المطبوعة. كل مكوّن رئيسي يحتل لوحة أو أكثر ويرتبط بالناقل عبر منفذه.',
    en:'The bus is a set of conductors across a board, with slots along it that hold printed circuit boards. Each major component occupies one or more boards and plugs into the bus through its slot.'}},

{ch:6, who:'t', cam:'bp2', tags:['bpnew'],
 h:{ar:'لوحة تعطلت؟ تُسحب وتُستبدل.', en:'A board failed? Pull it and swap it.'},
 p:{ar:'هذا الترتيب هو الأكثر ملاءمة: يمكن شراء نظام صغير ثم توسيعه بإضافة لوحات. وإذا فشل مكوّن، تُزال لوحته وتُستبدل بسهولة.',
    en:'This arrangement is the most convenient: a small system can be bought and later expanded by adding boards. If a component fails, its board is easily removed and replaced.'}},

/* 07 Single-bus problems ------------------------------------------------- */
{ch:7, who:'t', cam:'panel', panel:true, tags:[],
 h:{ar:'أجهزة أكثر، تأخير أكبر.', en:'More devices, more delay.'},
 p:{ar:'كلما زاد عدد الأجهزة المرفقة زاد طول الناقل، وزاد معه تأخير التوصيل. وهذا التأخير يؤثر سلبًا على الأداء.',
    en:'The more devices attached, the longer the bus and the greater the propagation delay. That delay can hurt performance.'}},

{ch:7, who:'t', cam:'panel', panel:true, tags:[],
 h:{ar:'ثم يصبح الناقل عنق زجاجة.', en:'Then the bus becomes a bottleneck.'},
 p:{ar:'عندما يقترب مجموع طلبات نقل البيانات من قدرة الناقل، يختنق النظام. لذلك معظم الأنظمة تستخدم النواقل المتعددة.',
    en:'When total data-transfer demand approaches the capacity of the bus, the system chokes. That is why most systems use multiple buses.'}},

/* 08 Multiple buses ------------------------------------------------------ */
{ch:8, who:'t', cam:'panel', panel:true, tags:[],
 h:{ar:'التقليدية: ثلاثة نواقل مرتبة.', en:'Traditional: three buses in tiers.'},
 p:{ar:'ناقل محلي يربط المعالج بالذاكرة السريعة. ناقل النظام يحمل الذاكرة الرئيسية. وناقل التوسعة يحمل أجهزة الإدخال والإخراج عبر رابط خاص.',
    en:'A local bus links the processor to the cache. The system bus carries main memory. An expansion bus carries the I/O devices through an interface.'}},

{ch:8, who:'t', cam:'panel', panel:true, morph:true, tags:[],
 h:{ar:'عالية الأداء: ناقل سريع للأجهزة السريعة.', en:'High performance: a fast bus for fast devices.'},
 p:{ar:'الأجهزة السريعة مثل الشبكة المحلية والفيديو و SCSI تنتقل إلى ناقل عالي السرعة قريب من المعالج. الأجهزة البطيئة تبقى على ناقل التوسعة.',
    en:'Fast devices such as LAN, video and SCSI move to a high-speed bus close to the processor. Slower devices stay on the expansion bus.'}},

/* 09 Bus types ----------------------------------------------------------- */
{ch:9, who:'d', cam:'both', tags:['cpu','mem','addr','data'],
 h:{ar:'مخصصة: لكل وظيفة خطوطها.', en:'Dedicated: each job has its own lines.'},
 p:{ar:'في الخطوط المخصصة (Dedicated) خطوط العناوين منفصلة عن خطوط البيانات، فيعبر العنوان والبيانات في الوقت نفسه.',
    en:'With dedicated lines, the address lines are separate from the data lines, so address and data cross at the same time.'},
 extra:'<div class="wire">'+W.a('ADDR')+' ▸▸▸<br>'+W.d('DATA')+' ▸▸▸</div>'},

{ch:9, who:'d', cam:'mux', tags:['cpu','mem','mux'],
 h:{ar:'مشتركة: الخطوط نفسها، بالدور.', en:'Multiplexed: same lines, in turns.'},
 p:{ar:'في الخطوط المشتركة (Multiplexed) يعبر العنوان أولًا ثم البيانات على الخطوط نفسها. خطوط أقل وتكلفة أقل، لكن التحكم أعقد والأداء أقل.',
    en:'With multiplexed lines, the address crosses first and then the data, on the same lines. Fewer lines and lower cost, but more complex control and lower performance.'},
 extra:'<div class="wire">'+W.a('ADDR')+' ▸ '+W.d('DATA')+' ▸</div>'},

/* 10 Arbitration --------------------------------------------------------- */
{ch:10, who:'d', cam:'top', tags:['cpu','mem','io','ctrl'],
 h:{ar:'وحدتان تطلبان الناقل.', en:'Two modules request the bus.'},
 p:{ar:'هناك أكثر من متحكم مربوط مع الناقل، ومتحكم واحد فقط يستطيع استخدامه في كل مرة. من يقرر؟',
    en:'More than one controller is attached to the bus, and only one can use it at a time. Who decides?'}},

{ch:10, who:'d', cam:'arb', tags:['cpu','io','arb'],
 h:{ar:'مركزي: جهاز واحد يوزّع الأدوار.', en:'Centralized: one device hands out turns.'},
 p:{ar:'في التحكم المركزي (Centralized) جهاز واحد يتحكم بالناقل ويخصص الوقت لكل من يريد استخدامه. قد يكون وحدة منفصلة أو جزءًا من المعالج.',
    en:'In centralized arbitration a single device controls the bus and allocates time to whoever wants it. It may be a separate module or part of the processor.'}},

{ch:10, who:'d', cam:'dist', tags:['master','slave','io'],
 h:{ar:'موزّع: الوحدات تتفق بينها.', en:'Distributed: modules agree among themselves.'},
 p:{ar:'في التحكم الموزع (Distributed) لا توجد وحدة تحكم مركزية. كل وحدة فيها منطق تحكم، وتعمل الوحدات معًا لمشاركة الناقل. من يأخذه يصير المسيطر (Master) والطرف الآخر الخادم (Slave).',
    en:'In distributed arbitration there is no central controller. Each module contains control logic and the modules act together to share the bus. The one that gets it becomes the master; the other side is the slave.'}},

/* 11 Timing -------------------------------------------------------------- */
{ch:11, who:'d', cam:'panel', panel:true, tags:[],
 h:{ar:'متزامن: الكل يتبع الساعة.', en:'Synchronous: everyone follows the clock.'},
 p:{ar:'في التوقيت المتزامن (Synchronous) كل حدث يقع عند نبضة من ساعة مركزية مشتركة ومتصلة بجميع الأجهزة.',
    en:'In synchronous timing every event happens on a pulse of a central clock shared by all devices.'}},

{ch:11, who:'d', cam:'panel', panel:true, tags:[],
 h:{ar:'غير متزامن: مصافحة بدل الساعة.', en:'Asynchronous: a handshake, no clock.'},
 p:{ar:'في التوقيت غير المتزامن (Asynchronous) لا توجد ساعة مشتركة. المعالج يرسل إشارة القراءة، والذاكرة تضع البيانات ثم ترد بإشعار. كل حدث يسبّب الذي بعده.',
    en:'In asynchronous timing there is no shared clock. The processor asserts read, memory places the data and answers with acknowledge. Each event causes the next.'}},

{ch:11, who:'d', cam:'panel', panel:true, tags:[],
 h:{ar:'والكتابة بالمصافحة نفسها.', en:'Writing uses the same handshake.'},
 p:{ar:'في الكتابة يضع المعالج العنوان والبيانات معًا، ثم يرسل إشارة الكتابة. الذاكرة تنسخ البيانات وترد بإشعار.',
    en:'For a write, the processor places the address and the data together, then asserts write. Memory copies the data and answers with acknowledge.'}},

/* 12 Width and transfer types -------------------------------------------- */
{ch:12, who:'d', cam:'both', tags:['addr','data'],
 h:{ar:'عرضان، وأثران مختلفان.', en:'Two widths, two effects.'},
 p:{ar:'عرض ناقل العناوين يحدد سعة الذاكرة التي يمكن الوصول إليها. عرض ناقل البيانات يحدد عدد الخانات المنقولة في المرة، فيؤثر على الأداء.',
    en:'Address bus width sets how much memory can be reached. Data bus width sets how many bits move at a time, so it affects performance.'}},

{ch:12, who:'d', cam:'panel', panel:true, tags:[],
 h:{ar:'خمسة أنواع من النقل.', en:'Five types of transfer.'},
 p:{ar:'كلها تُبنى من العنوان والبيانات نفسها. الفرق في الترتيب.',
    en:'All are built from the same address and data. The difference is the order.'}},

/* 13 Wrap-up ------------------------------------------------------------- */
{ch:13, who:'all', cam:'end', last:true, tags:['cpu','mem','io','ctrl','addr','data'],
 h:{ar:'عملية قراءة واحدة. ثلاثة نواقل.', en:'One read. Three buses.'},
 p:{ar:'العنوان يحدد المكان. التحكم يحدد العملية والدور والوقت. والبيانات تحمل القيمة.',
    en:'Address says where. Control says what, whose turn, and when. Data carries the value.'},
 extra:{ar:'<p class="team">إبراهيم زريبة، أحمد التومي، محمد دوزان</p><p class="src">تنظيم ومعمارية الحاسوب CS317، المحاضرة 4: النواقل. د. المبروك صالح، قسم علوم الحاسوب، جامعة الرفاق الأهلية.</p>',
        en:'<p class="team">Ibrahim Zreba, Ahmed Al-Toumi, Mohamed Dozan</p><p class="src">Computer Organization &amp; Architecture CS317, Lecture 4: Buses. Dr. Al-Mabrouk Saleh, Computer Science Department, Al-Refaq University.</p>'}}
];

/* Strings drawn inside the 2D panels. */
BUS.L = {
  bits:{ar:'خانة', en:'bit'},
  parallel:{ar:'خانة تُنقل بالتوازي في كل مرة', en:'bits moved in parallel each time'},
  instr:{ar:'التعليمة في الذاكرة: 64 خانة', en:'Instruction in memory: 64 bits'},
  dbus32:{ar:'ناقل البيانات: 32 خطًّا', en:'Data bus: 32 lines'},
  inCpu:{ar:'المعالج', en:'Processor'},
  accesses:{ar:'مرات الوصول إلى الذاكرة', en:'Memory accesses'},
  alines:{ar:'خطوط العناوين', en:'Address lines'},
  locations:{ar:'موقعًا في الذاكرة', en:'memory locations'},
  memmap:{ar:'الذاكرة: كل مربع 256 موقعًا', en:'Memory: each square is 256 locations'},
  sig4:[
    {ar:'كتابة في الذاكرة', en:'Memory write', c:'MEM WRITE', d:{ar:'كتابة البيانات التي على متن الناقل في الموقع المعنون', en:'Data on the bus is written into the addressed location'}},
    {ar:'قراءة من الذاكرة', en:'Memory read', c:'MEM READ', d:{ar:'قراءة البيانات من الموقع المعنون ووضعها على متن الناقل', en:'Data from the addressed location is placed on the bus'}},
    {ar:'كتابة في وحدة الإدخال والإخراج', en:'I/O write', c:'I/O WRITE', d:{ar:'إخراج البيانات التي على متن الناقل إلى منفذ معنون', en:'Data on the bus is output to the addressed I/O port'}},
    {ar:'قراءة من وحدة الإدخال والإخراج', en:'I/O read', c:'I/O READ', d:{ar:'إدخال البيانات من منفذ معنون ووضعها على متن الناقل', en:'Data from the addressed I/O port is placed on the bus'}}
  ],
  sig7:[
    {ar:'طلب المقاطعة', en:'Interrupt request', c:'INT REQ', d:{ar:'هناك مقاطعة لا تزال تنتظر', en:'An interrupt is pending'}},
    {ar:'إقرار المقاطعة', en:'Interrupt ACK', c:'INT ACK', d:{ar:'تم التعرف على المقاطعة المنتظرة', en:'The pending interrupt has been recognized'}},
    {ar:'طلب الناقل', en:'Bus request', c:'BUS REQ', d:{ar:'وحدة تريد السيطرة على الناقل', en:'A module needs control of the bus'}},
    {ar:'منح الناقل', en:'Bus grant', c:'BUS GRANT', d:{ar:'الوحدة الطالبة مُنحت السيطرة على الناقل', en:'The requesting module has been granted the bus'}},
    {ar:'إرسال التسليم', en:'Transfer ACK', c:'XFER ACK', d:{ar:'البيانات وُضعت على متن الناقل أو قُبلت منه', en:'Data has been placed on, or accepted from, the bus'}},
    {ar:'الساعة', en:'Clock', c:'CLOCK', d:{ar:'تُستخدم لمزامنة العمليات', en:'Used to synchronize operations'}},
    {ar:'الإعادة', en:'Reset', c:'RESET', d:{ar:'تهيئة جميع الوحدات', en:'Initializes all modules'}}
  ],
  delay:{ar:'تأخير التوصيل', en:'Propagation delay'},
  busLen:{ar:'طول الناقل', en:'Bus length'},
  devices:{ar:'جهازًا على ناقل واحد', en:'devices on one bus'},
  demand:{ar:'مجموع طلبات النقل', en:'Total transfer demand'},
  capacity:{ar:'قدرة الناقل', en:'Bus capacity'},
  bottleneck:{ar:'عنق زجاجة', en:'Bottleneck'},
  n:{ /* schematic node names */
    cpu:{ar:'المعالج', en:'Processor'}, cache:{ar:'ذاكرة سريعة', en:'Cache'}, bridge:{ar:'ذاكرة سريعة / جسر', en:'Cache / bridge'},
    lio:{ar:'متحكم إدخال/إخراج محلي', en:'Local I/O controller'}, mem:{ar:'الذاكرة الرئيسية', en:'Main memory'},
    xif:{ar:'ربط بالناقل التوسعي', en:'Expansion bus interface'},
    net:{ar:'شبكة', en:'Network'}, lan:{ar:'شبكة LAN', en:'LAN'}, scsi:{ar:'SCSI', en:'SCSI'}, modem:{ar:'مودم', en:'Modem'}, serial:{ar:'تسلسلي', en:'Serial'},
    fw:{ar:'FireWire', en:'FireWire'}, gfx:{ar:'رسوميات', en:'Graphics'}, video:{ar:'فيديو', en:'Video'}, fax:{ar:'فاكس', en:'FAX'}
  },
  b:{
    local:{ar:'ناقل محلي', en:'Local bus'}, system:{ar:'ناقل النظام', en:'System bus'},
    exp:{ar:'ناقل التوسعة', en:'Expansion bus'}, hs:{ar:'ناقل عالي السرعة', en:'High-speed bus'},
    single:{ar:'ناقل واحد', en:'Single bus'}
  },
  t:{
    clock:{ar:'الساعة', en:'Clock'}, status:{ar:'خطوط الحالة', en:'Status lines'}, address:{ar:'خطوط العنوان', en:'Address lines'},
    aen:{ar:'تفعيل العنوان', en:'Address enable'}, read:{ar:'قراءة', en:'Read'}, write:{ar:'كتابة', en:'Write'},
    dataL:{ar:'خطوط البيانات', en:'Data lines'}, ack:{ar:'إشعار', en:'Acknowledge'},
    statusV:{ar:'إشارات الحالة', en:'Status signals'}, addrV:{ar:'عنوان مستقر 2A40', en:'Stable address 2A40'},
    dataV:{ar:'بيانات صحيحة', en:'Valid data'},
    sync:{ar:'قراءة متزامنة: ثلاث دورات ساعة', en:'Synchronous read: three clock cycles'},
    aread:{ar:'قراءة غير متزامنة', en:'Asynchronous read'}, awrite:{ar:'كتابة غير متزامنة', en:'Asynchronous write'}
  },
  x:{
    addr:{ar:'عنوان', en:'Address'}, dr:{ar:'قراءة بيانات', en:'Data read'}, dw:{ar:'كتابة بيانات', en:'Data write'},
    dd:{ar:'بيانات', en:'Data'}, wait:{ar:'زمن الوصول', en:'Access time'},
    rows:[
      {ar:'قراءة', en:'Read'}, {ar:'كتابة', en:'Write'},
      {ar:'قراءة، تعديل، كتابة', en:'Read-modify-write'},
      {ar:'قراءة بعد الكتابة', en:'Read-after-write'},
      {ar:'نقل قالب بيانات', en:'Block'}
    ],
    time:{ar:'الزمن', en:'Time'}
  }
};

/* The three acts. Each card is shown full screen after the state numbered in `after`,
   at the hand-over from one presenter to the next. */
BUS.ACTS = [
  {n:'01', who:'a', after:0, kick:{ar:'الفصل الأول', en:'Act one'}, title:{ar:'ما هو الناقل؟', en:'What is a bus?'},
   topics:[{ar:'تعريف الناقل', en:'What a bus is'}, {ar:'ناقل البيانات', en:'Data bus'}, {ar:'ناقل العناوين', en:'Address bus'}, {ar:'ناقل التحكم', en:'Control bus'}]},
  {n:'02', who:'t', after:11, kick:{ar:'الفصل الثاني', en:'Act two'}, title:{ar:'كيف يعمل؟ ولماذا لا يكفي ناقل واحد؟', en:'How does it work? Why is one bus not enough?'},
   topics:[{ar:'كيف يعمل الناقل', en:'How the bus works'}, {ar:'التركيب النموذجي', en:'Physical structure'}, {ar:'مشاكل الناقل الفردي', en:'Single-bus problems'}, {ar:'النواقل المتعددة', en:'Multiple buses'}]},
  {n:'03', who:'d', after:19, kick:{ar:'الفصل الثالث', en:'Act three'}, title:{ar:'كيف يُصمَّم الناقل؟', en:'How is a bus designed?'},
   topics:[{ar:'أنواع الناقل', en:'Bus type'}, {ar:'طريقة التحكيم', en:'Arbitration'}, {ar:'التزامن', en:'Timing'}, {ar:'عرض الناقل', en:'Bus width'}, {ar:'نوع نقل البيانات', en:'Transfer type'}]}
];

/* The closing read, one step per press of Space, before the last state. */
BUS.STEPS = [
  {c:'ADDR 2A40', ar:'المعالج يضع العنوان 2A40 على ناقل العناوين.', en:'The processor puts address 2A40 on the address bus.'},
  {c:'MEM READ', ar:'يرسل إشارة «قراءة من الذاكرة» على ناقل التحكم.', en:'It asserts Memory Read on the control bus.'},
  {c:'DATA 1011 0010', ar:'الذاكرة تضع البيانات على ناقل البيانات، والمعالج يستلمها.', en:'Memory places the data on the data bus and the processor takes it.'}
];
BUS.STEPUI = {kick:{ar:'رحلة القراءة', en:'The read, step by step'}, step:{ar:'الخطوة', en:'Step'}};

/* Planned seconds per state, for the presenter's timer: 15 minutes in all. */
BUS.PLAN = {a:24, t:34, d:27, all:20, card:8, step:8};
BUS.TOOLS = {
  index:{ar:'الفهرس', en:'Index'}, opening:{ar:'الافتتاح', en:'Opening'}, closing:{ar:'الختام', en:'Closing'},
  keys:{ar:'المسافة: التالي · Shift + المسافة: السابق · G: الفهرس · F: ملء الشاشة',
        en:'Space: next · Shift + Space: back · G: index · F: full screen'}
};

export default BUS;
