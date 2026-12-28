/* 字卡：打字、選風格，輸出透明背景的圖片或影片。所有繪製都在這台電腦的瀏覽器裡完成。 */
'use strict';
const FONTS = { round: ['圓體', 'card-round'], black: ['粗黑體', 'card-black'], serif: ['粗明體', 'card-serif'], kai: ['楷體', 'card-kai'], retro: ['復古油墨', 'card-retro'] };
/* 一款風格由下往上疊：w 外框粗細（字高的倍數）、c 顏色或漸層、at 位移、glow 光暈、deep 立體厚度；face 是字身。 */
const CARDS = [
  ['shout', '開場大喊', '綜藝', 'black', '#2f7fe0', { under: [{ w: .34, c: '#10244f', at: [.02, .05] }, { w: .27, c: '#ffffff' }, { w: .12, c: '#e5341d' }], face: ['#fff8b0', '#ffd21f', '#ffab00'], fx: 'shine' }],
  ['mc', '主持人', '綜藝', 'black', '#ffb84d', { under: [{ w: .32, c: '#3a0d63', at: [.02, .05] }, { w: .25, c: '#ffffff' }, { w: .1, c: '#7a2bd6' }], face: ['#f3e4ff', '#c58bff', '#8b3df0'], fx: 'shine' }],
  ['plain', '清楚白字', '綜藝', 'black', '#5b8c5a', { under: [{ w: .26, c: '#111111' }], face: ['#ffffff', '#f1f3f7'] }],
  ['box3d', '厚厚積木', '綜藝', 'round', '#ffd84a', { under: [{ w: .14, c: '#0c4a52', deep: [14, .01, .011] }, { w: .14, c: '#ffffff' }], face: ['#3fe0cf', '#0fa7a0'], line: ['#d6fffa', .03] }],
  ['comic', '漫畫網點', '綜藝', 'round', '#8fd3ff', { under: [{ w: .28, c: '#141414', at: [.04, .045] }, { w: .24, c: '#141414' }, { w: .15, c: '#ffffff' }], face: ['#ff9d2e', '#ff6a00'], fx: 'dots' }],
  ['tape', '封鎖線', '綜藝', 'black', '#6a6f7a', { under: [{ w: .25, c: '#ffffff' }, { w: .17, c: '#151515' }], face: ['#ffe03a', '#ffc800'], fx: 'stripe' }],
  ['jelly', '果凍', '可愛', 'round', '#ffe1ec', { under: [{ w: .32, c: '#ff9cc0', at: [0, .045] }, { w: .28, c: '#ffffff' }, { w: .1, c: '#ff5f97' }], face: ['#ffd3e3', '#ff86b3'], fx: 'shine', jump: 30 }],
  ['lemon', '檸檬汽水', '可愛', 'round', '#8ed8f0', { under: [{ w: .3, c: '#2b8c5a', at: [0, .04] }, { w: .26, c: '#ffffff' }, { w: .09, c: '#39b06f' }], face: ['#fdffc2', '#f0e53a'], fx: 'bubble', jump: 20 }],
  ['toast', '烤吐司', '可愛', 'round', '#bfe3c8', { under: [{ w: .33, c: '#7b4a1f' }, { w: .25, c: '#fff4dc' }], face: ['#f0b25e', '#c97a2b'], line: ['#ffdca3', .03], jump: 35 }],
  ['party', '派對彩色', '可愛', 'round', '#3d3a78', { under: [{ w: .33, c: '#1c1a44', at: [.01, .04] }, { w: .25, c: '#ffffff' }], each: [['#ff9aa8', '#ff3b63'], ['#ffd98a', '#ff9d1c'], ['#c6f59a', '#46c24f'], ['#a7e6ff', '#2c9df2'], ['#e2c2ff', '#9b57f5']], fx: 'shine', jump: 40 }],
  ['fire', '燃起來', '熱血', 'black', '#28130f', { under: [{ w: .3, c: '#ffffff', glow: ['#ff4a10', .3] }, { w: .21, c: '#8f0d00' }], face: ['#ffe45c', '#ff8a00', '#f02a00'], line: ['#fff6c8', .025], lean: 8 }],
  ['alarm', '緊急插播', '熱血', 'black', '#d9dfe8', { under: [{ w: .33, c: '#200000' }, { w: .24, c: '#ffffff' }, { w: .14, c: '#200000' }], face: ['#ff5140', '#d9000d'], lean: 6 }],
  ['versus', '對決', '熱血', 'black', '#1f2b46', { under: [{ w: .28, c: '#050a18', at: [.02, .04] }, { w: .18, c: '#ffffff' }], face: [[0, '#ff5a3c'], [.5, '#ff5a3c'], [.5, '#2478ff'], [1, '#2478ff']], lean: 10 }],
  ['speed', '衝刺', '熱血', 'black', '#ffce3a', { under: [{ w: .25, c: '#0a2f63', at: [.02, .035] }, { w: .15, c: '#ffffff' }], face: ['#66e6ff', '#0a7cff'], fx: 'speed', lean: 16 }],
  ['gold', '金獎', '金屬', 'serif', '#6e1220', { under: [{ w: .18, c: '#3f1d00', deep: [8, .004, .011] }, { w: .18, c: '#5e3100' }, { w: .1, c: ['#fff6c2', '#c98714', '#ffeb9a', '#96590a'] }], face: [[0, '#fff7c4'], [.44, '#f2bd2c'], [.52, '#935605'], [.6, '#dd9a18'], [1, '#ffeb95']], line: ['#fff8d8', .025] }],
  ['steel', '鋼鐵', '金屬', 'black', '#7c1a20', { under: [{ w: .25, c: '#0d1118', at: [.015, .04] }, { w: .15, c: ['#ffffff', '#76839a', '#e8eef7', '#4b5567'] }], face: [[0, '#fbfdff'], [.46, '#a3afc1'], [.52, '#3a4455'], [.62, '#7a879c'], [1, '#eff4fa']], line: ['#ffffff', .025] }],
  ['blood', '毛骨悚然', '恐怖', 'serif', '#4a474e', { under: [{ w: .17, c: '#120000', glow: ['#a80000', .22] }], face: ['#ff3434', '#7a0000'], fx: 'crack' }],
  ['ghost', '陰陽怪氣', '恐怖', 'kai', '#1d2038', { under: [{ w: .12, c: '#5c6cf0', glow: ['#7a8aff', .38] }], face: ['#ffffff', '#bcc6ff'], jump: 45 }],
  ['letter', '溫柔手寫', '優雅', 'kai', '#a7917d', { under: [{ w: .15, c: '#ffffff', glow: ['#fff3df', .25] }], face: ['#8b5a3c', '#5e3823'] }],
  ['bloom', '花開', '優雅', 'serif', '#c79bae', { under: [{ w: .15, c: '#f0709c', glow: ['#ffd9e6', .25] }], face: ['#ffffff', '#ffe6ee'] }],
  ['kissa', '昭和喫茶', '日系', 'retro', '#ead9b8', { under: [{ w: .24, c: '#fff8ea' }, { w: .08, c: '#6b2f1c' }], face: ['#b5472f', '#7d2618'] }],
  ['festival', '夏日祭典', '日系', 'retro', '#16345e', { under: [{ w: .3, c: '#0a1a33', at: [.015, .04] }, { w: .22, c: '#fff5dc' }], face: ['#ff6a4a', '#d9261c'] }],
  ['neon', '霓虹招牌', '特效', 'round', '#14121f', { under: [{ w: .12, c: '#19d3ff', glow: ['#19d3ff', .4] }, { w: .07, c: '#a8f1ff', glow: ['#19d3ff', .14] }], face: ['#ffffff', '#eafcff'] }],
  ['glitch', '訊號不良', '特效', 'black', '#23262f', { under: [{ w: .05, c: '#00e5ff', at: [-.045, 0] }, { w: .05, c: '#ff1f5a', at: [.045, .01] }, { w: .05, c: '#0a0b10' }], face: ['#ffffff', '#ffffff'], fx: 'scan' }]
].map(([id, name, group, font, bg, look]) => ({ id, name, group, font, bg, ...look }));
const MOVES = [['none', '不動'], ['pop', '逐字彈出'], ['slam', '重砸登場'], ['slide', '側邊滑入'], ['type', '打字機'], ['shake', '一直抖'], ['wave', '波浪'], ['beat', '心跳']];
const RATIOS = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] };
const BACKS = [['stage', '舞台'], ['check', '透明格'], ['black', '深色'], ['green', '綠幕'], ['own', '放截圖']];
const QUICK = ['真的假的！', '等一下⋯⋯', '*重點*來了', '笑到不行', '太感人了', '照顧自己也很重要'];
const CARD0 = { text: '今天的\n*重點*來了！', style: 'shout', font: '', hue: 0, out: 100, lean: 0, gap: 0, jump: 0, tall: false, move: 'pop', secs: 3, fade: true, ratio: '16:9', x: .5, y: .5, size: 24, back: 'stage' };
const MISS = {"black": "ﾠ", "serif": "ﾠ", "kai": "〪〭〮〯〫〬〱〲亃亄仈仚仴伂伄伅伒伓伔伳伿佌佒佪侀侅侇侐侕侺俀俇俖俴倇倎倗倠倱倵偅偋偑偛偞偠偤偨偩偫偮偳傂傇傋傞傮傰傶傸傽傿僁僈僋僓僗僛僠僪僸儃儊儜儠儢儤儥儩儰冞冹凗刉刞刡刱剢剫剬剭剼劋劮勂勓勫勯勴匎匒匢匰匴匷厊厏厒厗厜厞厧厬吇吘吙吜吤吷呁呅呏呡呬咰咶哠哤哫哸哻唃唋唒唴啒啽喍喕喡喣嗂嗕嗢嗼嗿嘂嘄嘕嘳嘺嘾噈噊噞噮噳噾嚁嚂嚍嚗嚘嚝嚧嚽囆囋圁圔圚圛圠坅坲垀垗垘垥垶垹垼埐埢埥埩埬埱堁堔堛堜堥堬堮堳堷堸堹堻塉塎塛塣塴塶塺塻墂墆墇墎墏墔墥墱墽墿壉壏壒壛壣夃夎奊奜奱奷奿妎妐妠妱妴妵妼妽姇姌姏姖姠姡姭姴姺娊娏娕娞娮娷娾婂婃婈婐婑婒婓婛婜婝婟婩婰婽媋媎媏媔媝媥媦媩媰媶媷媹嫀嫇嫊嫍嫝嫞嫟嫨嫬嫴嫶嫷嫸嫹嬁嬂嬇嬏嬓嬚嬞嬠嬦嬧嬼孇孈孎孷宎宒宨寊寋寎寠寣寪寲尌尳屇屔屖屪屳岆岋岏岒岓岝岟岤岥岮岯岰峆峈峊峌峐峔峖峚峞峟峷峸峹崏崝崥崨崰崲崵崷崸崹崺崼嵀嵉嵑嵕嵞嵢嵣嵥嵧嵨嵱嵷嵹嵺嵼嵿嶀嶆嶈嶉嶚嶜嶞嶡嶭嶯嶱嶵巀巆巏巑巕帄帎帠帢帤帴帾幁幊幋幍幏幓幜幝幦幩幭幯庂庈庉庌庍庛庢庣庬庮庲廅廇廗廘廜廦廧廮廯廲弅弚弣弤弰彃彋彏彯彴彸彾徖徟徥徦徲徶徻徾徿忀忁忕忯忴怉怋怌怑怓怢怤怬怭怮怲怴怷恀恄恌恘恛恞恦恮恲悀悇悐悜悷悹悺惀惁惃惈惌惍惤惾惿愄愅愋愘愝愩愮愯愲愶愻慀慅慉慏慔慖慛慞慡慦慲慹憀憉憌憛憡憪憰憳憴憵憸憼憿懅懖懠懤懥懧懩懪懫懭懮懰懱懹懻戁戃戫戺抁抎抩抭抯抰抳抸拫拰拲拸拺拻挀挋挏挬挭挴挸捁捇捈捊捑捖捚捰捸捼掁掅掍掑揂揊揓揗揘揟揥揧揨揯揱搎搘搚搫搮搷搹摍摡摥摦摨摫摬摮摲摿撊撌撗撜撱擃擏擙擨擫攁攃攇攌攍攐攓攗攠攡攭攳敊敤敥敪敯敶敼敿斀斔斖斞斪斻旍旓旚昅昋昢昦昲昹晇晑晲晼暀暆暊暔暡暩暯暰暷暺暽曊曋曒曘曞曤曫曭曮朄朠朹朻朼朾杍杚杬杸杹杽枃枆枎枮枺柉柋柌柍柛柣柦柪柭柸柼栚栜栠栥栦栨栮栵栺桏桻桽梀梉梊梋梑梒梤梪梬棇棌棎棜棝棞棦棩棳棴棷椔椕椯椼楁楄楅楈楉楋楌楎楏楑楖楘楰楶楺榐榓榗榚榞榡榩榬榯榳榵榶榹榽槂槄槆槉槦槬槮槸樄樆樇樉樍樥樦樧樻樼橀橁橉橍橎橏橕橝橠橧橨橩橭橯橶檅檌檒檓檕檚檡檤檦檭檶檷檹檺檽櫅櫇櫏櫐櫙櫠櫮櫯櫰櫹欀欈欘欚欥欨欭欯欳欴欼歂歊歋歍歑歞歭歾殈殌殎殏殑殔殙殟殥殦殧殰殶毃毄毇毊毠毢毤毦毲毻氀氃氋氠氻汃汌汒汥汦汱汸沀沎沰沶沷泀泍泒泭泲泹洀洃洉洍洖洠洬洯洷浀浘浢浧浨浶浺浽浾涀涃涆涋涳涺涻涽涾淉淔淗淢淣淭渀渃渜渨渱渳渵渻渿湀湅湆湇湒湕湚湤湥湱湷湸湹溒溗溙溛溣溤溰溾滐滖滜滱滵滶滼漀漃漅漇漎漜漞漟漡漮漰漺潀潃潎潐潒潡潧潪潫潬潳潻澅澓澕澖澞澢澰澲澸澺澿濄濈濌濍濎濏濝濢濣濦濧濭濲濴濷濻濿瀀瀊瀎瀖瀗瀙瀢瀤瀩瀪瀫瀸瀻瀿灁灅灆灉灖灗灚灛灟灡灢灦灪灱灴炂炃炄炑炩炴炾烅烆烍烒烗烡烢烸烼焀焂焋焍焎焛焟焣焥焨焲煂煄煍煔煘煝煪煰熂熆熐熞熡熤熧熩熪熼熽燅燆燇燘燛燢燤燨燰燱燲燽爂爃爅爙爞爢爣爦爩牄牉牊牏牞牬牰牳牶牼犆犈犉犌犎犐犑犓犕犘犚犝犞犣犤犥犦犩犪犵犿狅狋狑狘狚狜狟狣狤狦狪狫猀猈猏猑猒猣猦猧猭猳猵獀獊獑獙獝獞獟獡獥獩獳獶獽獿玂玬玸珔珘珚珜珼珿琌琝瑎瑏瑐瑵瑼瑿璔璚璭璯璶璷璾瓁瓂瓃瓋瓕瓗瓙瓨瓬瓵瓽瓾甂甇甈甋甐甒甝畣畽疀疄疘痋痑痝痭痵痶痷痸痻痽瘔瘚瘨瘯瘱瘽癐癓癚癵癹皉皊皏皒皫皯皵皽皾盄盓盚盰盳盵盺眃眅眐眑眓眕眧眱眳眹眻睌睕睙睧睯睼瞁瞂瞃瞈瞉瞗瞙瞛瞝瞡瞣瞲瞴瞺矂矄矉矊矌矎矏矐矔矕矘矠矷矹砃砅砎砏砐砓砨砪硈硉硢硥硰硱硹硻硾碀碄碅碠碢碤碬磃磄磍磛磝磢磥磩磪磭磿礂礉礔礗礛礜礝礣礥礭礯礹祄祌祑祒祡祣祩祪祰祳祴祹祽禂禈禐禓禗禜禬禭禲禶禷秅秎秠秶秷秺稄稊稐稒稓稕稛稢稦稫稰穔穘穛穧穬穱穻穾窇窉窏窐窔窙窢窫窱窲窷竀竁竮竷笀笁笅笉笎笓笚笝笣笰笲笻筄筡筣筸箈箊箌箛箤箹篊篎篕篜篞篟篣篧篫篹篻篽篿簁簂簅簊簎簐簜簢簥簭簳簼籅籇籈籉籊籚籦籫籺籿粀粈粊粌粖粣粴粻糐糑糔糪糮糷糽紁紌紎紏紒紨紶紸紻紽絇絊絑絒絔絘絟絧絩絫絼綅綒綔綩綼緀緂緆緎緛緧緮緰緳緷縃縌縍縎縓縔縜縤縥縪縰縸縼繀繂繉繌繓繗繜繟繣繲繴繵繺纀纋纗罊罜罞罬罺罼羉羍羒羛羜羠羦羬羭羳羵羷羺羻羾翇翉翐翑翗翜翞翢翨翪翭翲翴翵翿耛耟耴耹耾聇聈聏聑聜聧肂肒肕肵胅胉胏胑胕胦胻脀脙脭腃腄腇腏腛腜腞腢腶膌膟膧膬膮膱膲膷膹膼臄臅臇臐臗臡臦臷舑舕舼舽舿艂艒艓艛艜艞艡艩艬艭艵艼芀芅芐芔芞芺苀苂苃苪苬苭苰苵茙茠茤茥茦茪茻荂荈荋荎荴荶荾莁莃莈莋莌莏莐莔莗莤莥莮菃菄菆菋菕菗菛菞菤菧菨菬菮菳菺萐萒萛萫萯萰萶萷萺萻萿葀葂葃葄葋葌葍葐葔葝葞葟葥葨葽葾蒆蒏蒑蒘蒚蒛蒢蒤蒧蒩蒪蒫蒬蒮蒰蒶蓅蓌蓎蓒蓔蓗蓛蓩蓫蓶蓹蓻蓾蔇蔉蔋蔍蔎蔏蔒蔖蔙蔜蔝蔠蔤蔨蔩蔪蔮蔰蔱蕄蕇蕍蕑蕔蕛蕦蕧蕮蕱蕵蕶蕼薂薃薉薍薎薕薖薚薝薞薡薣薧薱薵薽藀藄藅藆藇藈藋藒藗藘藙藚藞藡藢藣藫藬藯藰藱藲藸藽蘁蘉蘌蘙蘜蘠蘣蘥蘪蘬蘮蘱蘲蘳蘴蘶蘹蘻蘾虃虇虈虋虌虖虥虨虪虭虳虴蚅蚇蚎蚐蚔蚗蚙蚞蚢蚥蚳蚷蚸蚹蚼蚽蚾蛂蛅蛈蛌蛓蛖蛗蛚蛜蛝蛢蛦蛨蛪蛵蛶蛷蜁蜌蜛蜠蜤蜦蜧蜪蜬蜭蜲蜳蜵蜸蝁蝆蝏蝐蝑蝔蝖蝞蝢蝧蝩蝫蝬蝳蝵蝷蝺螁螇螉螏螐螒螖螚螜螝螤螪螰螴螶螸螼蟂蟔蟗蟙蟝蟞蟡蟤蟦蟨蟺蟼蠀蠈蠉蠌蠝蠠蠤蠥蠦蠩蠪蠫蠬蠮蠯蠰蠳蠸蠾蠿衁衈衧衱衴衶衼袀袃袉袌袕袛袡袧袨袬袲袶袹裍裐裗裚裞裧裫裬裮裷裺褁褅褉褑褖褗褢褣褩褬褮褷褼襂襉襋襐襑襒襓襗襘襙襛襡襣襩襱襳襹襺襼覛覝覞覟覢覣覭覮覹覾觓觙觛觠觡觢觤觨觬觰觲觷觻觾訞訧訬訰訹訿詄詊詌詍詙詴詺誁誃誋誙誫誸誺誻誽諀諃諅諈諘諙諨諯諰諵諻諿謆謈謍謑謒謕謘謜謞謣謤謥謧謪謯謰謱謵謶謺謻謽譂譅譇譈譋譐譑譒譕譗譝譣譥譧譹譻讂讄讈讘谹谻谾豂豃豅豋豏豜豟豤豥豩豯豰豱豲豵豷豽貀貁貄貑貕貗貚貜貣貥貵貹貾賌賗賝賟賥賳賹贀贂贆贙赨赲赹赻赽趀趉趎趏趓趛趜趠趥趧趪趬趭趮趶趹跓跘跜跠跧跾踀踂踃踇踍踑踓踗踙踚踛踤踥踾踿蹖蹗蹝蹥蹪蹸躆躌躎躖躟躠躣躤躨躩軂軉軓軗軘軜軞軠軡軦軧軩軬軮軯軴軵軶軷輁輆輍輎輐輑輖輘輚輠輤輲轃轈轋轏轐轑轓轖轙轚轛轠迉迖迗迡迣迼迾迿逜逽逿遫遳遻遾邔邞邟邥邧郔郖郘郠郣郥郩郱郲郹郺郻鄁鄇鄈鄍鄎鄐鄝鄟鄤鄦鄨鄬鄵鄸鄻鄿酀酁酄酟酠酨醀醏醓醙醝醟醠醥醧醷釢釨釫釱釳釸鈌鈏鈖鈙鈭鈲鉒鉓鉖鉡鉣鉰鉹鉽銂銇銋銌銔銝銡銢銤銴銵鋀鋄鋍鋎鋡鋷鋾錉錋錌錎錓錔錖錭錴錹鍎鍐鍕鍞鍡鍣鍷鍻鎀鎃鎉鎍鎎鎑鎕鎙鎟鎥鎨鎱鎴鏎鏒鏕鏙鏣鏧鏬鏮鏼鏾鏿鐀鐆鐉鐊鐌鐑鐕鐖鐪鐬鐰鐷鐹鐼鑆鑇鑉鑋鑏鑐鑗鑝鑩鑮鑯鑳鑴鑸钀钃镺镻镼镽閍閐閞閮閵閷闀闅闛闟闣阞阠阣阤阹阺陃陊陓陫陭陯陱陾隀隇隒隓隢隬隿雂雈雓雔雗雡雥雵雸雽雿霋霐霒霘霟霥霩霬霮霯霵霺霿靇靋靲靻靾鞂鞃鞈鞊鞎鞗鞙鞤鞪鞷鞻韄韇韎韏韐韕韖韗韘韟韣韥韰韸韺韽頖頛頝頧頨頩頯顁顃顄顅顈顉顊顐顜顝顟顠顤顩顪顲颩颬颲颽颾飁飂飉飋飌飶飹飺餀餇餥餩餪餫餯餰饇饎饓饖饙饛饡馣馫馰馲馵馻馽駂駇駋駌駍駎駏駖駗駣駤駥駧駩駴駶駷駺駽駾騆騇騔騚騛騜騝騢騥騩騪騬騴騹騺騽騿驆驈驉驓驔驙驞驠驧驨骻髇髊髍髐髬髶髺髼鬄鬊鬕鬗鬤鬫鬵鬺鬾鬿魒魕魖魡魤魦魧魰魱魻魼鮂鮅鮇鮛鮤鮥鮯鮵鮽鮿鯄鯚鯜鯞鯠鯥鯦鯬鯸鰎鰝鰫鰴鰽鰿鱄鱌鱎鱐鱕鱞鱢鱦鱱鱳鱴鱹鳦鳪鳭鳱鳵鳹鳺鳻鳼鳿鴀鴄鴅鴐鴔鴘鴙鴠鴢鴩鴭鴮鴱鴶鴸鵅鵊鵋鵌鵔鵖鵗鵘鵚鵛鵧鵨鵱鵳鵴鵵鵸鵽鵿鶀鶁鶅鶈鶌鶐鶔鶙鶛鶜鶝鶞鶟鶢鶣鶦鶧鶨鶭鶳鶶鶷鶾鷅鷋鷌鷍鷐鷑鷒鷕鷘鷜鷡鷢鷣鷤鷨鷩鷬鷮鷵鷶鷷鷻鷾鸁鸃鸄鸅鸆鸉鸋鸍鸐鸔麆麉麊麍麎麔麙麚麛麜麠麡麧麮麷黀黂黈黓黖黚黤黫黭黳黺鼀鼁鼆鼏鼖鼘鼚鼛鼜鼞鼣鼤鼨鼭鼮鼰鼲鼳鼵鼶鼸齀齂齃齈齌齍齛齝齞齤齥齫齸齹齺龒龤ﾠﾡﾢﾣﾤﾥﾦﾧﾨﾩﾪﾫﾬﾭﾮﾯﾰﾱﾲﾳﾴﾵﾶﾷﾸﾹﾺﾻﾼﾽﾾￂￃￄￅￆￇￊￋￌￍￎￏￒￓￔￕￖￗￚￛￜ￩￪￫￬￭￮", "retro": "〄〒〘〙〚〛〜〝〞〟〠〡〢〣〤〥〦〧〨〩〪〭〮〯〫〬〰〱〲〳〴〵〶〷〸〹〺〻〼〽〿ゔゕゖゟ゠ヷヸヹヺヿ㊣㎎㎏㎜㎝㎞㎡㏄㏎㏑㏒㏕丏丮丳乿亃亄亹仈仚仜仱仴伂伄伅伒伓伔伬伭伳伾伿佁佉佌佒佡佪佫佸佹佽侀侁侂侅侇侐侕侜侞侳侺侻俀俁俇俋俓俖俙俴俷倇倎倓倕倗倛倠倧倰倱倳倵倷偁偅偊偋偑偓偗偛偞偟偠偡偢偤偨偩偪偫偮偳傂傃傇傋傎傒傛傜傞傮傰傶傸傽傿僁僄僈僋僓僔僗僛僝僠僤僪僯僰僶僸僽僿儃儊儌儓儗儜儠儢儤儥儦儩儭儮儰儴儵儹儽兙兛兝兞兟兡兣冔冘冞冹凎凐凔凗凘凞刉刌刞刡刱刲刵剆剒剕剚剟剢剫剬剭剸剻剼劀劋劗劘劙劮勂勓勩勫勯勴勷匉匊匋匎匑匒匜匟匢匰匴匷匽卄卼厊厎厏厒厔厗厜厞厤厧厬厹吇吘吙吜吤吰吷呁呅呇呏呠呡呣呥呫呬呯呺咈咑咘咠咡咮咰咶咷咺哃哅哠哤哫哷哸哻唃唈唋唎唒唗唦唲唴唻啈啋啍啎啑啒啢啽啿喍喎喒喕喡喣喦喭喿嗀嗂嗃嗈嗊嗏嗕嗛嗢嗧嗼嗿嘂嘄嘒嘕嘝嘪嘳嘺嘽嘾噀噅噆噈噊噞噣噮噰噳噾噿嚁嚂嚃嚄嚍嚗嚘嚚嚝嚧嚪嚫嚬嚭嚲嚽囆囋囍圁圂圌圔圚圛圞圠圢圴坁坅坋坒坢坰坲坴坽垀垏垔垕垗垘垙垚垝垟垥垶垹垼垽垿埁埌埐埢埥埧埩埬埮埰埱埳埵埶埻堁堄堈堌堎堐堔堛堜堣堥堧堨堩堬堭堮堲堳堶堷堸堹堻堿塈塉塎塓塕塛塝塣塨塯塴塶塺塻塼塿墂墆墇墈墋墎墏墐墑墔墝墠墡墣墥墬墯墱墽墿壂壈壉壏壒壔壖壛壝壣壧壨壴壾壿夃夆夌夎夒夗奊奜奡奫奰奱奲奷奼奾奿妀妅妎妏妐妘妠妡妢妦妧妱妴妵妶妼妽姀姁姃姇姈姌姎姏姖姛姞姠姡姤姩姭姱姲姳姴姵姷姺姽姾娀娊娏娕娖娙娞娭娮娳娷娹娾婂婃婄婇婈婌婍婐婑婒婓婖婗婘婛婜婝婞婟婤婥婩婰婻婼婽媃媊媋媎媏媐媓媔媗媜媝媞媟媢媥媦媩媬媯媰媴媶媷媹媻媿嫀嫄嫆嫇嫈嫊嫍嫕嫙嫛嫝嫞嫟嫢嫥嫨嫬嫭嫮嫳嫴嫶嫷嫸嫹嫽嫿嬁嬂嬃嬇嬏嬐嬓嬔嬚嬞嬠嬣嬥嬦嬧嬨嬮嬯嬼嬽孇孈孋孍孎孮孷宎宒宧宨宬宭寁寊寋寍寎寑寖寙寠寣寪寯寱寲尃尌尟尰尳屇屔屖屩屪屭屳屴屼岆岉岊岋岏岒岓岕岝岟岠岤岥岧岪岮岯岰峆峈峉峊峌峏峐峓峔峖峗峘峚峛峞峟峬峮峱峷峸峹峿崀崌崏崒崝崣崥崨崰崲崳崵崶崷崸崹崺崼崿嵀嵁嵃嵅嵉嵑嵕嵞嵢嵣嵥嵧嵨嵱嵲嵷嵹嵺嵼嵽嵾嵿嶀嶆嶈嶉嶊嶍嶒嶓嶕嶚嶜嶞嶟嶡嶨嶩嶪嶭嶯嶰嶱嶲嶴嶵巀巂巃巆巇巏巑巕巘巟巠巹巿帄帊帎帗帠帡帢帣帤帨帩帴帾幁幊幋幍幏幓幙幜幝幠幦幧幨幩幪幭幮幯幰庂庈庉庌庍庛庢庣庤庨庪庬庮庱庲庴廅廆廇廌廎廔廗廘廙廜廞廥廦廧廮廯廲弅弚弝弢弣弤弨弮弰弶彃彄彉彋彏彯彴彶彸彽彾徆徖徟徥徦徫徯徲徶徻徾徿忀忁忔忕忣忥忨忯忳忴忷忺怉怋怌怑怓怗怚怞怢怤怬怭怮怲怳怴怷怹恀恄恇恉恌恓恔恘恛恞恦恮恲悀悆悇悈悎悐悕悜悢悰悷悹悺惀惁惃惄惈惉惌惍惎惏惔惙惛惤惵惸惼惾惿愄愅愊愋愓愔愘愝愩愮愯愲愶愻慀慁慅慆慉慏慔慖慛慞慡慦慬慲慹慺憀憃憉憌憍憓憛憟憡憪憭憯憰憱憳憴憵憸憼憿懁懅懖懘懠懤懥懧懩懪懫懭懮懰懱懹懻戁戃戄戠戣戫戭戺扂扆扊扙扜扢扥扺扻扽抁抇抈抎抏抩抪抭抮抯抰抳抴抶抸拫拰拲拸拺拻挀挋挍挏挬挭挴挸挻捁捄捇捈捊捑捖捚捰捵捸捼掁掅掍掑掤掯掽揂揅揊揓揕揗揘揝揟揥揧揨揯揱揳搊搎搒搕搘搚搥搫搮搯搰搳搷搹摋摍摐摓摛摡摥摦摨摫摬摮摰摲摴摽摿撉撊撌撗撜撦撱撽擃擏擖擙擨擩擫擿攁攃攇攌攍攐攓攗攠攡攦攩攭攲攳攽敁敃敊敓敜敤敥敪敯敳敶敹敺敻敼敿斀斁斄斒斔斖斝斞斠斢斨斪斮斳斶斸斻斿旂旍旐旓旚旝旞旟旲旳旴旵旼旽昄昅昈昋昍昑昒昡昢昦昫昲昳昹昺晇晊晑晛晜晪晱晲晸晹晻晼暀暆暊暋暐暔暕暟暡暩暪暯暰暵暷暺暻暽曀曊曋曌曏曒曘曞曣曤曨曫曭曮曶朁朄朅朓朘朠朡朢朣朹朻朼朾杅杇杋杍杕杚杝杬杴杶杸杹杻杽枃枆枍枎枑枒枔枙枟枮枲枺柂柅柈柉柋柌柍柛柟柣柦柪柭柲柶柷柸柼栒栔栚栜栟栠栥栦栨栭栮栯栵栺栻桋桏桭桯桲桵桹桻桼桽梀梇梉梊梋梌梐梑梒梜梣梤梩梪梫梬梮梲梴棇棌棎棐棓棜棝棞棤棦棨棩棪棫棬棳棴棶棷棸棽椆椇椑椓椔椕椗椯椲椳椵椷椸椻椼楀楁楄楅楈楉楋楌楎楏楑楒楖楘楟楥楩楰楶楺榃榐榓榗榙榚榞榡榤榥榩榬榯榰榳榵榶榹榽槂槄槆槉槏槥槦槬槮槱槴槶槷槸槼槾樀樄樆樇樈樉樍樏樕樝樥樦樧樲樴樻樼樿橀橁橉橍橎橏橑橔橕橖橚橝橞橠橤橧橨橩橪橭橯橶檁檃檅檇檌檒檓檕檖檚檛檞檟檡檤檥檦檭檴檶檷檹檺檽櫅櫆櫇櫋櫌櫍櫏櫐櫙櫜櫠櫡櫫櫮櫯櫰櫱櫹欀欂欃欈欋欑欓欗欘欙欚欥欨欬欭欯欳欴欻欼欿歂歅歈歊歋歍歑歖歞歠歭歶歾殈殌殎殏殑殔殙殟殠殢殣殥殦殧殰殶殽毃毄毇毈毉毊毌毞毠毢毣毤毦毧毨毰毲毷毸毻毼毾氀氁氂氃氄氉氋氝氠氥氶氻汃汋汌汏汒汥汦汧汭汱汸汻沀沄沇沋沎沜沝沰沴沶沷泀泂泃泆泇泍泑泒泩泬泭泲泹洀洃洈洉洊洍洏洐洑洖洝洠洢洨洬洭洯洰洴洷洺洿浀浂浘浟浢浧浨浭浰浵浶浺浻浽浾浿涀涃涄涆涋涍涐涒涘涳涴涷涺涻涽涾淂淈淉淊淍淐淓淔淗淛淜淟淢淣淭淴淽渀渃渜渢渨渰渱渳渵渶渻渽渿湀湁湅湆湇湉湋湑湒湕湚湝湡湤湥湦湨湱湴湷湸湹溈溍溎溒溔溗溙溛溞溠溣溤溦溮溰溳溹溾滀滃滆滈滊滍滐滖滜滫滭滱滵滶滻滼滽漀漃漅漇漈漊漍漎漒漘漙漜漞漟漡漥漧漮漰漵漷漹漺漻漼潀潃潎潏潐潒潓潕潚潝潡潣潧潩潪潫潬潳潻潽潾澅澋澐澒澓澔澕澖澞澢澥澨澫澬澭澯澰澲澸澺澼澽澿濄濈濊濋濌濍濎濏濜濝濢濣濦濧濨濭濲濴濷濻濿瀀瀊瀌瀍瀎瀔瀖瀗瀙瀜瀢瀤瀩瀪瀫瀯瀱瀴瀷瀸瀺瀻瀼瀿灀灁灂灅灆灈灉灊灒灖灗灚灛灟灠灡灢灥灦灨灩灪灱灴灺炂炃炄炑炓炚炟炡炩炴炾烅烆烇烍烎烑烒烓烔烗烞烠烡烢烶烸烻烼烿焀焂焆焋焌焍焎焛焞焟焢焣焥焨焮焲焺煁煂煃煄煋煍煐煓煔煘煚煝煟煣煪煰熀熂熆熉熐熛熜熞熡熤熧熩熪熲熸熼熽熿燀燅燆燇燏燘燚燛燡燢燤燨燰燱燲燽爂爃爅爇爊爓爔爙爚爞爟爢爣爦爩牁牂牄牉牊牏牓牞牣牪牬牰牳牶牷牻牼犆犈犉犌犎犐犑犓犕犗犘犚犝犞犡犣犤犥犦犨犩犪犮犵犺犽犿狅狉狊狋狑狔狖狘狚狜狟狣狤狦狪狫狶狾狿猀猇猈猋猏猑猒猘猣猦猧猭猰猲猳猵猺猼獀獂獃獉獊獌獑獘獙獚獛獝獞獟獡獢獥獦獧獩獮獳獶獽獿玁玂玃玅玈玊玒玓玔玕玗玝玠玡玤玦玬玭玴玵玶玸玼玾玿珃珆珇珋珌珓珔珗珘珚珛珜珝珫珴珶珼珿琀琁琄琈琋琌琖琝琠琡琣琤琫琭琱瑂瑆瑊瑍瑎瑏瑐瑑瑒瑔瑧瑮瑱瑲瑵瑹瑼瑽瑿璅璆璈璊璒璔璕璗璚璠璡璥璪璫璭璯璱璲璵璶璷璸璻璾瓀瓁瓂瓃瓋瓕瓗瓘瓙瓛瓝瓟瓡瓥瓨瓬瓵瓻瓽瓾甀甂甇甈甋甐甒甔甖甗甝甡甹甿畇畟畣畽畾疀疄疌疐疘疪疻疿痁痋痎痏痐痑痗痝痭痯痵痶痷痸痻痽瘈瘏瘑瘔瘖瘚瘜瘝瘣瘨瘯瘱瘲瘽癐癓癙癚癵癹癿皁皉皊皏皒皕皝皪皫皭皯皵皻皽皾盄盉盓盚盝盩盬盭盰盳盵盷盺眃眅眊眐眑眒眓眕眝眣眧眱眲眳眴眹眻眽睄睅睊睋睌睍睎睒睔睕睖睙睟睠睧睮睯睼瞁瞂瞃瞈瞉瞕瞗瞙瞚瞛瞜瞝瞡瞣瞫瞱瞲瞴瞷瞺矂矄矉矊矌矎矏矐矔矕矘矙矞矠矨矰矱矲矷矹砃砅砆砎砏砐砓砢砨砪砫砮砯砱砳砵硈硉硊硍硜硠硢硥硰硱硹硻硾碀碃碄碅碏碔碙碞碠碢碤碨碬碻磃磄磈磌磍磎磏磛磝磞磠磢磥磩磪磭磹磻磼磾磿礂礄礉礌礔礗礛礜礝礡礣礥礧礨礩礭礯礵礸礹礿祄祅祊祋祌祏祑祒祔祡祣祤祩祪祫祰祲祳祴祹祽禂禈禋禐禒禓禕禖禗禘禜禠禡禢禤禨禫禬禭禲禴禶禷禸秅秎秏秖秜秝秞秠秶秷秺稄稊稌稐稑稒稓稕稛稢稦稨稫稯稰穄穈穊穔穖穘穚穛穜穟穧穨穬穭穮穱穵穻穾窅窇窉窊窋窌窏窐窔窙窢窫窱窲窴窷窾竀竁竘竤竮竷笀笁笅笉笎笓笚笝笢笣笭笯笰笲笴笻筀筄筎筡筣筤筦筩筭筶筸箂箈箊箌箎箑箖箛箤箯箵箷箹箾篊篎篔篕篘篜篞篟篢篣篧篨篫篰篲篴篸篹篻篽篿簁簂簃簅簆簉簊簎簐簙簜簝簠簢簥簨簩簬簭簰簳簹簻簼籅籇籈籉籊籓籚籛籦籧籫籯籸籺籿粀粈粊粌粔粖粣粯粴粻糐糑糔糪糮糱糷糽紁紃紌紎紏紒紖紝紞紟紨紶紸紻紽紾絁絇絊絑絒絓絔絘絟絧絩絫絯絺絻絼絿綀綄綅綌綍綎綒綔綖綝綡綧綩綪綼緀緁緂緅緆緉緌緎緛緧緮緰緳緷緺縃縌縍縎縏縓縔縗縚縜縠縤縥縩縪縰縳縸縼繀繂繄繉繌繓繗繘繜繟繠繣繨繲繴繵繶繸繺纀纁纆纇纋纑纕纗纙纚缹缾缿罃罊罋罏罛罜罝罞罥罦罬罭罳罺罻罼罽罿羉羍羑羒羕羖羛羜羠羢羦羬羭羱羳羵羷羺羻羾翂翃翇翉翏翐翑翗翛翜翞翢翣翨翪翬翭翯翲翴翵翷翽翾翿耇耏耛耟耤耰耴耹耾聇聈聏聐聑聜聝聤聧聸肂肊肐肒肕肙肣肵肸胅胇胈胉胊胏胑胔胕胣胦胵胹胻胾脀脁脕脙脝脟脡脭脺腃腄腇腏腒腛腜腞腢腤腯腲腶腷膆膇膌膍膗膙膞膟膢膧膫膬膮膱膲膴膷膹膼臄臅臇臐臒臕臗臛臝臞臡臦臩臮臲臷臸臹臿舋舑舕舝舠舥舲舼舽舿艂艅艎艐艑艒艓艕艖艗艛艜艞艡艣艩艬艭艵艼芀芅芐芓芔芚芛芞芠芢芧芵芶芺芼苀苂苃苖苨苪苬苭苰苲苵苶茀茍茙茞茠茢茤茥茦茩茪茷茻茿荁荂荄荈荋荌荎荓荴荶荺荾莁莃莈莋莌莍莏莐莔莕莗莙莝莤莥莦莮莯菂菃菄菆菉菋菑菕菗菙菛菞菢菤菧菨菬菮菳菵菺菼菾萉萐萒萛萫萭萯萰萲萳萴萶萷萹萺萻萿葀葂葃葄葅葇葋葌葍葐葔葖葝葞葟葠葥葧葨葰葴葽葾蒆蒍蒏蒑蒘蒚蒛蒝蒠蒢蒤蒧蒨蒩蒪蒫蒬蒮蒰蒱蒶蓂蓅蓇蓌蓎蓏蓒蓔蓗蓛蓧蓨蓩蓫蓱蓲蓳蓶蓷蓹蓺蓻蓾蔂蔇蔈蔉蔊蔋蔍蔎蔏蔒蔖蔙蔜蔝蔠蔤蔧蔨蔩蔪蔮蔯蔰蔱蔾蕄蕅蕇蕍蕑蕔蕛蕝蕠蕡蕥蕦蕧蕬蕮蕱蕵蕶蕸蕼薂薃薆薉薋薍薎薕薖薘薚薝薞薠薡薢薣薧薱薳薴薵薽薾薿藀藂藄藅藆藇藈藋藑藒藗藘藙藚藞藟藡藢藣藦藨藫藬藭藯藰藱藲藸藽蘀蘁蘉蘌蘘蘙蘛蘜蘟蘠蘡蘣蘤蘥蘦蘪蘬蘮蘱蘲蘳蘴蘵蘶蘹蘻蘾虀虃虆虇虈虋虌虒虓虖虙虡虣虤虥虨虩虪虭虰虳虴虷蚅蚆蚇蚎蚐蚑蚔蚖蚗蚘蚙蚚蚞蚡蚢蚥蚳蚷蚸蚹蚼蚽蚾蚿蛁蛂蛃蛅蛈蛌蛓蛖蛗蛚蛜蛝蛢蛣蛦蛨蛪蛫蛵蛶蛷蜁蜄蜋蜌蜎蜙蜛蜠蜤蜦蜧蜨蜪蜬蜭蜰蜲蜳蜵蜸蜼蝀蝁蝂蝃蝆蝍蝏蝐蝑蝔蝖蝘蝚蝜蝞蝡蝢蝧蝩蝫蝬蝭蝯蝳蝵蝷蝺螁螇螉螏螐螑螒螖螘螚螜螝螤螪螮螰螲螴螶螸螹螼螾蟂蟃蟅蟉蟌蟔蟗蟘蟙蟜蟝蟞蟟蟡蟢蟤蟦蟨蟫蟭蟴蟺蟼蟿蠀蠁蠂蠈蠉蠋蠌蠗蠙蠜蠝蠠蠤蠥蠦蠨蠩蠪蠫蠬蠮蠯蠰蠳蠵蠷蠸蠽蠾蠿衁衃衈衋衎衕衚衧衪衭衯衱衴衶衼袀袃袉袌袎袑袕袘袛袟袡袧袨袬袲袶袸袹袺袽袾裀裋裍裐裗裚裛裞裧裫裬裮裶裷裺裻褁褅褆褉褋褎褑褔褖褗褘褢褣褦褧褩褬褭褮褯褱褵褷褼褾襂襆襉襋襏襐襑襒襓襗襘襙襚襛襜襡襢襣襩襫襮襱襳襶襹襺襼覛覝覞覟覢覣覤覭覮覶覹覾觓觕觙觛觟觠觡觢觤觨觩觬觭觰觲觷觺觻觾觿訞訧訬訰訹訿詀詄詅詊詌詍詗詙詴詶詷詺誁誃誋誏誖誙誫誸誺誻誽諀諃諅諆諈諓諔諕諘諙諝諨諯諰諲諴諵諻諿謆謈謋謍謏謑謒謓謕謘謜謞謢謣謤謥謧謪謮謯謰謱謵謶謷謺謻謽譂譅譇譈譊譋譐譑譒譔譕譗譝譠譣譥譧譨譪譭譸譹譺譻譾讂讄讅讆讈讋讔讘讟谹谻谼谽谾豂豃豅豋豏豗豜豝豟豤豥豦豨豩豯豰豱豲豵豶豷豻豽貀貁貄貆貏貐貑貒貕貗貙貚貜貣貤貥貵貹貾賌賏賗賙賝賟賥賨賮賱賳賵賹贀贂贆贉贕贙赨赩赬赮赯赲赸赹赻赽趀趉趌趍趎趏趐趓趛趜趠趡趥趧趪趫趬趭趮趶趹跅跇跐跓跘跜跠跢跧跮跰跱跲跴跾踀踂踃踄踆踇踍踑踒踓踕踖踗踘踙踚踛踠踤踥踦踧踳踶踸踼踾踿蹅蹍蹎蹖蹗蹜蹝蹞蹡蹢蹥蹪蹸蹻躆躈躌躎躕躖躗躟躠躣躤躨躩軂軉軑軓軘軜軝軞軠軡軥軦軧軨軩軬軮軯軱軴軵軶軷軿輀輁輂輆輈輍輎輐輑輖輗輘輚輠輣輤輬輮輲輴輵輶輷轃轇轈轋轏轐轑轒轓轕轖轘轙轚轛轝轞轠辴迉迍迖迗迠迡迣迶迻迼迾迿逌逜逤逴逽逿遫遳遻遾邅邆邍邔邘邞邟邠邥邧邲邽邿郈郋郔郕郖郘郙郚郠郣郥郩郪郬郰郱郲郳郹郺郻郼郿鄀鄁鄃鄅鄇鄈鄋鄍鄎鄏鄐鄑鄚鄛鄜鄝鄟鄠鄡鄤鄦鄨鄩鄪鄫鄬鄮鄳鄵鄸鄻鄾鄿酀酁酄酅酓酕酟酠酨醀醁醄醆醊醏醓醙醝醟醠醥醧醨醰醲醳醷醼醽醾釂釢釨釪釫釬釱釳釴釸釽鈅鈌鈏鈒鈖鈙鈚鈜鈤鈭鈱鈲鈶鉆鉊鉌鉏鉒鉓鉖鉠鉡鉣鉥鉯鉰鉶鉹鉽銂銇銊銋銌銍銔銗銙銝銡銢銤銴銵銶鋀鋄鋆鋊鋋鋍鋎鋑鋘鋞鋡鋷鋾錉錋錌錍錎錓錔錖錤錧錩錪錭錴錹鍉鍌鍎鍏鍐鍑鍕鍙鍞鍡鍣鍧鍭鍱鍷鍹鍻鎀鎃鎈鎉鎍鎎鎑鎒鎕鎙鎛鎞鎟鎡鎥鎨鎯鎱鎲鎴鎷鏎鏏鏒鏔鏕鏙鏚鏣鏦鏧鏬鏮鏶鏺鏻鏼鏾鏿鐀鐆鐉鐊鐌鐍鐎鐏鐑鐕鐖鐩鐪鐬鐰鐷鐹鐻鐼鑆鑇鑉鑋鑏鑐鑕鑗鑝鑨鑩鑮鑯鑳鑴鑶鑸钀钂钃镺镻镼镽閈閍閐閛閜閞閟閮閰閵閷閺闀闅闉闑闒闓闚闛闟闠闣闤阞阠阣阤阭阰阹阺陃陊陎陑陓陫陭陯陱陼陾隀隇隉隑隒隓隞隡隢隤隩隬隮隿雂雃雈雓雔雗雘雚雝雟雡雥雱雵雸雽雿霂霅霋霐霒霘霝霟霠霢霣霥霦霨霩霫霬霮霯霵霺霿靇靋靘靪靬靮靰靲靷靸靻靽靾靿鞀鞂鞃鞈鞊鞎鞗鞙鞚鞝鞞鞡鞢鞤鞥鞪鞬鞮鞶鞷鞹鞻鞿韄韅韇韍韎韏韐韔韕韖韗韘韝韟韣韥韰韱韸韺韽韾頀頄頍頖頛頝頞頠頧頨頩頯頲頵顁顃顄顅顈顉顊顐顑顒顜顝顟顠顣顤顩顪顲颩颬颭颲颸颻颽颾颿飀飁飂飉飋飌飣飥飶飹飺餀餂餇餈餕餖餗餟餥餩餪餫餭餯餰餱餺饁饇饎饓饖饘饙饛饟饡馜馡馣馧馫馯馰馲馵馹馺馻馽駂駃駇駉駋駌駍駎駏駓駖駗駜駣駤駥駧駩駪駬駰駴駶駷駹駺駼駽駾騂騃騄騆騇騉騊騋騑騔騕騚騛騜騝騞騠騢騣騤騥騧騩騪騬騱騲騴騹騺騽騿驆驈驉驌驐驒驓驔驖驙驞驠驦驧驨骫骳骴骹骻髆髇髊髍髐髬髲髳髶髺髼髽髾鬁鬄鬅鬊鬋鬌鬎鬐鬑鬒鬕鬗鬙鬠鬤鬫鬳鬵鬷鬺鬾鬿魆魊魋魌魒魕魖魙魛魟魡魤魦魧魨魰魱魶魺魻魼魾鮀鮂鮅鮆鮇鮈鮛鮤鮥鮦鮯鮵鮶鮽鮿鯃鯄鯓鯕鯙鯚鯜鯞鯠鯥鯦鯬鯷鯸鰅鰋鰎鰜鰝鰫鰬鰴鰶鰼鰽鰿鱀鱁鱄鱊鱋鱌鱍鱎鱐鱕鱞鱢鱣鱦鱨鱮鱱鱳鱴鱵鱹鳦鳪鳭鳱鳲鳵鳷鳹鳺鳻鳼鳽鳿鴀鴄鴅鴐鴔鴗鴘鴙鴠鴢鴥鴩鴭鴮鴱鴳鴶鴷鴸鴽鵀鵃鵅鵊鵋鵌鵏鵔鵖鵗鵘鵚鵛鵟鵧鵨鵩鵱鵳鵴鵵鵷鵸鵹鵽鵿鶀鶁鶂鶄鶅鶆鶈鶊鶋鶌鶐鶒鶔鶗鶙鶛鶜鶝鶞鶟鶠鶡鶢鶣鶦鶧鶨鶪鶬鶭鶱鶳鶵鶶鶷鶹鶾鷃鷅鷇鷈鷊鷋鷌鷍鷎鷐鷑鷒鷕鷖鷘鷛鷜鷞鷟鷡鷢鷣鷤鷨鷩鷫鷬鷮鷰鷴鷵鷶鷷鷻鷾鷿鸀鸁鸂鸃鸄鸅鸆鸇鸉鸋鸍鸏鸐鸑鸒鸓鸔鸗麀麃麆麉麊麍麎麔麙麚麛麜麠麡麤麧麮麰麷黀黂黈黓黕黖黚黤黦黫黭黮黰黳黵黺鼀鼁鼆鼊鼏鼒鼖鼘鼚鼛鼜鼞鼣鼤鼥鼨鼩鼪鼫鼭鼮鼰鼱鼲鼳鼵鼶鼸齀齂齃齇齈齉齌齍齕齗齘齛齝齞齤齥齫齮齯齰齱齵齸齹齺齾龑龒龘龤兀嗀︳︴﹐﹒﹔﹕﹖﹗﹙﹚﹛﹜﹝﹞﹟﹠﹡﹢﹣﹤﹥﹦﹩﹪﹫ﾠﾡﾢﾣﾤﾥﾦﾧﾨﾩﾪﾫﾬﾭﾮﾯﾰﾱﾲﾳﾴﾵﾶﾷﾸﾹﾺﾻﾼﾽﾾￂￃￄￅￆￇￊￋￌￍￎￏￒￓￔￕￖￗￚￛￜ￤￦￨￩￪￫￬￭￮"};

const noise = (n) => { const v = Math.sin(n * 91.7 + 4.3) * 24634.633; return v - Math.floor(v); };
const hueMemo = new Map();
function turn(hex, deg) {
  if (!deg) return hex; const key = hex + deg; if (hueMemo.has(key)) return hueMemo.get(key);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo; let out = hex;
  if (d) { const l = (hi + lo) / 2, s = d / (1 - Math.abs(2 * l - 1)), h = hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; out = `hsl(${(h * 60 + deg + 720) % 360} ${Math.min(100, s * 100)}% ${l * 100}%)`; }
  if (hueMemo.size > 4000) hueMemo.clear(); hueMemo.set(key, out); return out;
}
const words = (c) => c.text.replace(/\*/g, '').trim() ? c.text : '字卡';
function fontOf(c, s) { const want = c.font || s.font, miss = MISS[want]; return miss && [...words(c)].some((x) => miss.includes(x)) ? 'round' : want; }
const css = (f, px) => `900 ${px}px "${FONTS[f][1]}","PingFang TC","Microsoft JhengHei",sans-serif`;
const ruler = document.createElement('canvas').getContext('2d');

/* 排版：座標以字高為單位，中心在 (0,0) */
function layout(c, s, font) {
  ruler.font = css(font, 100); let big = false, n = 0; const rows = [], jump = Math.min(100, c.jump + (s.jump || 0)) / 100, gap = c.gap / 100;
  for (const line of words(c).split('\n')) {
    const row = []; for (const ch of line) { if (ch === '*') { big = !big; continue; } const k = big ? 1.4 : 1; row.push({ ch, k, len: k * (c.tall ? 1.02 : ruler.measureText(ch).width / 100) }); }
    if (row.length) rows.push(row);
  }
  const thick = rows.map((r) => Math.max(...r.map((g) => g.k)) * 1.13), long = rows.map((r) => r.reduce((t, g) => t + g.len + gap, -gap)), H = thick.reduce((a, b) => a + b, 0), W = Math.max(...long), out = []; let across = -H / 2;
  rows.forEach((r, i) => { let along = -long[i] / 2; for (const g of r) { const mid = along + g.len / 2, line = across + thick[i] / 2 + (c.tall ? 0 : (thick[i] / 1.13 - g.k) * .42), side = n % 2 ? 1 : -1, amt = jump * (.55 + .45 * noise(n)); out.push({ ch: g.ch, k: g.k, x: c.tall ? -line : mid, y: (c.tall ? mid : line) + side * amt * .09, r: side * amt * .19 }); along += g.len + gap; n++; } across += thick[i]; });
  return { marks: out, w: c.tall ? H : W, h: c.tall ? W : H };
}
const back = (u) => { const v = u - 1; return 1 + 2.9 * v * v * v + 1.9 * v * v; };
/* t 是秒；回傳每個字和整體的位移、縮放、透明度 */
function motion(c, i, n, t) {
  const m = { x: 0, y: 0, s: 1, r: 0, a: 1 };
  if (c.move === 'pop') { const u = (t - i * Math.min(.08, .6 / n)) / .32; if (u <= 0) m.a = 0; else if (u < 1) m.s = Math.max(.01, back(u)); }
  else if (c.move === 'type') { if (t < i * Math.min(.11, 1.1 / n)) m.a = 0; }
  else if (c.move === 'shake') { const k = Math.floor(t * 15); m.x = (noise(k * 7 + i) - .5) * .09; m.y = (noise(k * 3 + i + 40) - .5) * .09; m.r = (noise(k + i * 9) - .5) * .11; }
  else if (c.move === 'wave') m.y = Math.sin(t * Math.PI * 2 - i * .7) * .11;
  return m;
}
function whole(c, t) {
  const g = { x: 0, y: 0, s: 1, a: 1 };
  if (c.move === 'slam') { const u = Math.min(1, t / .2); g.s = 1 + (1 - u * u) * .9; g.a = Math.min(1, u * 1.7); if (t > .2 && t < .55) { const k = (1 - (t - .2) / .35) * .08, j = Math.floor(t * 30); g.x = (noise(j) - .5) * 2 * k; g.y = (noise(j + 9) - .5) * 2 * k; } }
  if (c.move === 'slide') { const u = Math.min(1, t / .4); g.x = -(1 - back(u)) * 5; g.a = Math.min(1, u * 2); }
  if (c.move === 'beat') { const u = t % 1, bump = (at) => Math.exp(-((u - at) ** 2) / .004); g.s = 1 + .1 * (bump(.12) + .7 * bump(.34)); }
  if (c.fade && c.move !== 'none' && t > c.secs - .25) g.a *= Math.max(0, (c.secs - t) / .25);
  return g;
}
const settled = (c) => c.move === 'none' ? 0 : c.move === 'pop' ? 1 : c.move === 'type' ? 1.15 : c.move === 'slam' ? .56 : c.move === 'slide' ? .41 : Infinity;

function effect(x, s, em, W, H, glyphs) {
  x.globalCompositeOperation = 'source-atop';
  const rnd = (i, k) => noise(i * 37 + k * 5.3);
  if (s.fx === 'shine') glyphs(() => { const g = x.createLinearGradient(0, -.5 * em, 0, .05 * em); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,.18)'); x.fillStyle = g; x.beginPath(); x.ellipse(0, -.4 * em, .7 * em, .4 * em, 0, 0, 7); x.fill(); });
  else if (s.fx === 'bubble') glyphs((m, i) => { x.fillStyle = 'rgba(255,255,255,.8)'; for (let k = 0; k < 14; k++) { x.beginPath(); x.arc((rnd(i, k) - .5) * em, (rnd(i, k + 50) - .5) * em, (.012 + rnd(i, k + 90) * .025) * em, 0, 7); x.fill(); } });
  else if (s.fx === 'crack') glyphs((m, i) => { x.strokeStyle = 'rgba(30,0,0,.75)'; x.lineWidth = .014 * em; for (let k = 0; k < 4; k++) { let a = (rnd(i, k) - .5) * em, b = (rnd(i, k + 20) - .5) * em; x.beginPath(); x.moveTo(a, b); for (let q = 0; q < 4; q++) x.lineTo(a += (rnd(i, k * 7 + q) - .35) * .28 * em, b += (rnd(i, k * 9 + q + 30) - .35) * .28 * em); x.stroke(); } });
  else if (s.fx) {
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
    if (s.fx === 'dots') { x.fillStyle = 'rgba(255,255,255,.55)'; const p = .085 * em; x.beginPath(); for (let r = 0, y = 0; y < H; y += p, r++) for (let a = r % 2 * p / 2; a < W; a += p) { x.moveTo(a + p * .27, y); x.arc(a, y, p * .27, 0, 7); } x.fill(); }
    if (s.fx === 'stripe') { x.strokeStyle = '#141414'; x.lineWidth = .1 * em; x.beginPath(); for (let a = -H; a < W; a += .3 * em) { x.moveTo(a, H); x.lineTo(a + H, 0); } x.stroke(); }
    if (s.fx === 'scan') { x.fillStyle = 'rgba(20,30,60,.32)'; for (let y = 0; y < H; y += .06 * em) x.fillRect(0, y, W, .025 * em); }
    if (s.fx === 'speed') for (let k = 0; k < H / em * 14; k++) { x.fillStyle = k % 3 ? 'rgba(255,255,255,.55)' : 'rgba(0,30,110,.35)'; x.fillRect(noise(k) * W - .5 * em, noise(k + 70) * H, (.4 + noise(k + 5)) * em, (.008 + .018 * noise(k + 8)) * em); }
    x.restore();
  }
  x.globalCompositeOperation = 'source-over';
}
const spare = [document.createElement('canvas')];
/* 在 x 上以 (cx,cy) 為中心畫字卡，em 是一般字的字高（像素） */
function drawCard(x, c, s, em, cx, cy, t) {
  const W = x.canvas.width, H = x.canvas.height, font = fontOf(c, s), L = layout(c, s, font), all = t === null ? { x: 0, y: 0, s: 1, a: 1 } : whole(c, t), moves = L.marks.map((m, i) => t === null ? { x: 0, y: 0, s: 1, r: 0, a: 1 } : motion(c, i, L.marks.length, t));
  if (all.a <= 0) return; const lean = Math.tan((c.lean + (s.lean || 0)) * Math.PI / 180), thick = c.out / 100, down = .37 * em, hue = c.hue;
  const paint = (y, v) => { if (typeof v === 'string') return turn(v, hue); const g = y.createLinearGradient(0, -.48 * em, 0, .48 * em); v.forEach((p, i) => Array.isArray(p) ? g.addColorStop(p[0], turn(p[1], hue)) : g.addColorStop(i / (v.length - 1), turn(p, hue))); return g; };
  const glyphs = (y, fn, ox = 0, oy = 0) => L.marks.forEach((m, i) => { const a = moves[i]; if (!a.a) return; y.save(); y.translate(cx + all.x * em, cy + all.y * em); y.scale(all.s, all.s); y.transform(1, 0, -lean, 1, 0, 0); y.translate((m.x + a.x + ox) * em, (m.y + a.y + oy) * em); y.rotate(m.r + a.r); y.scale(m.k * a.s, m.k * a.s); y.font = css(font, em); y.textAlign = 'center'; y.lineJoin = y.lineCap = 'round'; fn(m, i); y.restore(); });
  const outline = (l, c0) => (m) => { x.lineWidth = l.w * em * thick; x.strokeStyle = x.fillStyle = c0; x.strokeText(m.ch, 0, down); x.fillText(m.ch, 0, down); };
  x.save(); x.globalAlpha = all.a;
  for (const l of s.under) {
    if (l.deep) { for (let k = l.deep[0]; k > 0; k--) glyphs(x, outline(l, paint(x, l.c)), l.deep[1] * k, l.deep[2] * k); continue; }
    glyphs(x, (m) => { const p = paint(x, l.c); if (l.glow) { x.shadowColor = turn(l.glow[0], hue); x.shadowBlur = l.glow[1] * em; outline(l, p)(m); } outline(l, p)(m); }, ...(l.at || []));
  }
  const f = spare[0]; f.width = W; f.height = H; const y = f.getContext('2d');
  glyphs(y, (m, i) => { y.fillStyle = paint(y, s.each ? s.each[i % s.each.length] : s.face); y.fillText(m.ch, 0, down); });
  effect(y, s, em, W, H, (fn) => glyphs(y, fn));
  if (s.line) { y.globalCompositeOperation = 'source-atop'; glyphs(y, (m) => { y.lineWidth = s.line[1] * em * .9; y.strokeStyle = turn(s.line[0], hue); y.strokeText(m.ch, 0, down); }); y.globalCompositeOperation = 'source-over'; }
  x.drawImage(f, 0, 0); x.restore();
}
const styleOf = (c) => CARDS.find((s) => s.id === c.style) || CARDS[0];
/* 畫滿整個畫面的一格；字太長會自動縮小，不會超出畫面 */
function drawFrame(x, c, t) {
  const W = x.canvas.width, H = x.canvas.height, s = styleOf(c), L = layout(c, s, fontOf(c, s)), lean = Math.abs(Math.tan((c.lean + (s.lean || 0)) * Math.PI / 180));
  const em = Math.min(c.size / 100 * Math.min(W, H), W * .95 / (L.w + L.h * lean + .5), H * .95 / (L.h + .5)); drawCard(x, c, s, em, c.x * W, c.y * H, t);
}

// ---------- 畫面 ----------
let K = null, cardFor = '', shot = null, cardLoop = 0, cardStart = 0, cardGroup = '全部', grabCard = null;
const cardFonts = () => Promise.all(Object.values(FONTS).map(([, f]) => document.fonts.load(`900 40px "${f}"`, '字')));
const cardView = () => `<main class="work"><section class="pane"><div class="stage grow" id="cstage"><canvas id="card" role="img" aria-label="字卡預覽，可以拖曳位置"></canvas></div>
<div class="row between under"><div class="chips">${BACKS.map(([k, t]) => `<button data-do="cback" data-v="${k}">${t}</button>`).join('')}${P && P.kind === 'video' && P.video ? '<button data-do="cback" data-v="film">目前的影片</button>' : ''}</div><div class="seg small">${Object.keys(RATIOS).map((r) => `<button data-do="cset" data-k="ratio" data-v="${r}">${r}</button>`).join('')}</div></div>
<div class="panel write"><textarea id="ctext" rows="2" maxlength="60" aria-label="字卡文字" placeholder="輸入字卡文字"></textarea><p class="soft">可以換行。用星號包住的字會放大，像 *重點*。直接拖曳畫面上的字可以移動位置。</p></div></section>
<aside class="side"><div class="seg top">${sideTabs([['style', '風格'], ['move', '動態'], ['fine', '微調']])}</div>
<div data-side="style" class="fill"><div class="chips" id="cgroups"></div><div id="cgrid"></div><button class="b" data-do="crandom">隨機一款</button></div>
<div data-side="move" class="scroll" hidden><div class="grid2">${MOVES.map(([k, t]) => `<button class="b" data-do="cset" data-k="move" data-v="${k}">${t}</button>`).join('')}</div><label class="set"><span>總長度<strong id="o-secs"></strong></span><input type="range" data-card="secs" min="1" max="10" step="0.5"></label><label class="check"><input type="checkbox" id="cfade">最後淡出</label><hr><div class="set"><span>常用句子</span><div class="chips wrapped">${QUICK.map((q) => `<button data-do="cquick" data-v="${esc(q)}">${esc(q.replace(/\*/g, ''))}</button>`).join('')}</div></div></div>
<div data-side="fine" class="scroll" hidden>${[['size', '大小', 8, 60], ['hue', '換色', -180, 180], ['out', '外框', 40, 170], ['lean', '傾斜', -25, 25], ['gap', '字距', -20, 50], ['jump', '跳動', 0, 100]].map(([k, t, a, b]) => `<label class="sl"><span>${t}</span><input type="range" data-card="${k}" min="${a}" max="${b}"><strong id="o-${k}"></strong></label>`).join('')}
<label class="sl font"><span>字型</span><select id="cfont"><option value="">依風格自動</option>${Object.entries(FONTS).map(([k, f]) => `<option value="${k}">${f[0]}</option>`).join('')}</select></label><div class="row two"><button class="b" data-do="ctall">直排</button><button class="b" data-do="creset2">恢復預設</button></div></div></aside></main>`;
const keepCard = () => { clearTimeout(keepCard.t); keepCard.t = setTimeout(() => saveSettings({ card: K }), 500); };
function setCard(part, thumbs) { Object.assign(K, part); if (part.move || part.style || part.secs) cardStart = performance.now(); keepCard(); cardUi(); if (thumbs) cardThumbs(); }
function cardUi() {
  if (!$('#card')) return; const tx = $('#ctext'); if (tx.value !== K.text) tx.value = K.text;
  $$('[data-card]').forEach((i) => { const k = i.dataset.card; i.value = K[k]; $('#o-' + k).textContent = K[k] + (k === 'secs' ? ' 秒' : ''); }); $('#cfade').checked = K.fade; $('#cfade').disabled = K.move === 'none'; $('#cfont').value = K.font;
  $$('[data-do=cset]').forEach((b) => b.classList.toggle('on', K[b.dataset.k] === b.dataset.v)); $$('[data-do=cback]').forEach((b) => b.classList.toggle('on', K.back === b.dataset.v)); $('[data-do=ctall]').classList.toggle('on', K.tall);
  $$('#cgrid [data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === K.style)); $$('#cgroups button').forEach((b) => b.classList.toggle('on', b.dataset.v === cardGroup));
}
function cardGrid() {
  $('#cgroups').innerHTML = ['全部', ...new Set(CARDS.map((s) => s.group))].map((g) => `<button data-do="cgroup" data-v="${g}">${g}</button>`).join('');
  $('#cgrid').innerHTML = CARDS.filter((s) => cardGroup === '全部' || s.group === cardGroup).map((s) => `<button data-do="cstyle" data-v="${s.id}"><canvas width="320" height="160"></canvas><span>${s.name}</span></button>`).join(''); cardUi(); cardThumbs();
}
let thumbRun = 0;
function cardThumbs() {
  const run = ++thumbRun, list = $$('#cgrid button'), long = words(K).replace(/\*/g, '').split('\n').sort((a, b) => b.length - a.length)[0], text = [...long].slice(0, 4).join('');
  const next = () => { if (run !== thumbRun) return; const end = performance.now() + 10; while (list.length && performance.now() < end) { const b = list.shift(), s = CARDS.find((v) => v.id === b.dataset.v), x = $('canvas', b).getContext('2d'); x.fillStyle = s.bg; x.fillRect(0, 0, 320, 160); const c = { ...CARD0, ...K, text, style: s.id, tall: false, gap: 0, jump: 0, lean: 0, x: .5, y: .5, size: 60 }; drawFrame(x, c, null); } if (list.length) requestAnimationFrame(next); };
  requestAnimationFrame(next);
}
function backdrop(x) {
  const W = x.canvas.width, H = x.canvas.height, s = styleOf(K);
  if ((K.back === 'own' || K.back === 'film') && shot) { const k = Math.max(W / shot.width, H / shot.height); x.drawImage(shot, (W - shot.width * k) / 2, (H - shot.height * k) / 2, shot.width * k, shot.height * k); return; }
  if (K.back === 'check') { const p = Math.round(W / 40); for (let y = 0; y * p < H; y++) for (let a = 0; a * p < W; a++) { x.fillStyle = (a + y) % 2 ? '#c4c4c4' : '#ffffff'; x.fillRect(a * p, y * p, p, p); } return; }
  x.fillStyle = K.back === 'black' ? '#17161c' : K.back === 'green' ? '#00b140' : s.bg; x.fillRect(0, 0, W, H);
  if (K.back === 'stage') { x.save(); x.translate(W / 2, H / 2); x.fillStyle = 'rgba(255,255,255,.16)'; const R = W + H; for (let i = 0; i < 18; i++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, i * Math.PI / 9, (i + .5) * Math.PI / 9); x.fill(); } x.restore(); }
}
function cardTick() {
  const el = $('#card'); if (!el) return; cardLoop = requestAnimationFrame(cardTick); const still = K.move === 'none' || matchMedia('(prefers-reduced-motion:reduce)').matches, t = still ? null : (performance.now() - cardStart) / 1000 % (K.secs + .5), key = still ? JSON.stringify(K) + (shot ? shot.width : 0) + cardTick.fonts : ''; if (key && key === cardTick.key) return; cardTick.key = key;
  const [W, H] = RATIOS[K.ratio], w = Math.round(W / 2), h = Math.round(H / 2); if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
  const x = el.getContext('2d'); backdrop(x); if (t === null || t < K.secs) drawFrame(x, K, t);
}
async function filmShot() {
  const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = `/api/project/${P.id}/file/${P.video.media}`;
  await new Promise((ok, no) => { v.onerror = () => no(new Error('影片畫面讀不出來。')); v.onloadeddata = () => { v.onseeked = ok; v.currentTime = Math.min(1, (v.duration || 1) / 3); }; });
  shot = document.createElement('canvas'); shot.width = v.videoWidth; shot.height = v.videoHeight; shot.getContext('2d').drawImage(v, 0, 0); v.removeAttribute('src'); v.load(); K.ratio = shot.width > shot.height * 1.2 ? '16:9' : shot.height > shot.width * 1.2 ? '9:16' : '1:1'; setCard({ back: 'film' });
}
function startCardTab() {
  if (!K) { K = { ...CARD0, ...(S.settings.card || {}) }; if (K.back === 'own' || K.back === 'film') K.back = 'stage'; if (!CARDS.some((s) => s.id === K.style)) K.style = 'shout'; if (!RATIOS[K.ratio]) K.ratio = '16:9'; }
  cardGrid(); cardStart = performance.now(); cardTick.key = 'x'; cancelAnimationFrame(cardLoop); cardTick();
  cardFonts().then(() => { cardTick.fonts = 1; cardThumbs(); cardTick.key = 'x'; }).catch(oops);
  const el = $('#card'); el.onpointerdown = (e) => { el.setPointerCapture(e.pointerId); const r = el.getBoundingClientRect(); grabCard = [e.clientX, e.clientY, K.x, K.y, r.width, r.height]; };
  el.onpointermove = (e) => { if (!grabCard) return; const g = grabCard, snap = (v) => Math.abs(v - .5) < .015 ? .5 : Math.min(.95, Math.max(.05, v)); K.x = snap(g[2] + (e.clientX - g[0]) / g[4]); K.y = snap(g[3] + (e.clientY - g[1]) / g[5]); };
  el.onpointerup = el.onpointercancel = () => { if (grabCard) keepCard(); grabCard = null; };
}
const cardName = () => (words(K).replace(/[^\p{L}\p{N}]/gu, '').slice(0, 12) || '字卡') + '_' + styleOf(K).name;
const toPng = (c) => new Promise((ok, no) => c.toBlob((b) => b ? ok(b) : no(new Error('圖片產生失敗。')), 'image/png'));
async function sendRaw(path, blob) { const r = await fetch('/api/' + path, { method: 'POST', headers: { 'X-App': '1', 'Content-Type': 'image/png' }, body: blob }), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; }
function fullFrame(c, t) { const [W, H] = RATIOS[c.ratio], cv = document.createElement('canvas'); cv.width = W; cv.height = H; drawFrame(cv.getContext('2d'), c, t); return cv; }
function trimmed(cv) {
  const w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data; let a = w, b = h, r = -1, u = -1;
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (d[(y * w + i) * 4 + 3] > 2) { if (i < a) a = i; if (i > r) r = i; if (y < b) b = y; u = y; }
  if (r < 0) return cv; const o = document.createElement('canvas'); o.width = r - a + 9; o.height = u - b + 9; o.getContext('2d').drawImage(cv, 4 - a, 4 - b); return o;
}
async function cardMovie() {
  const c = { ...K }, fps = 30, total = Math.round(c.secs * fps), hold = settled(c), fadeAt = c.fade && c.move !== 'none' ? c.secs - .25 : Infinity, order = [], times = []; let held = -1;
  for (let i = 0; i < total; i++) { const t = i / fps; if (t >= hold && t <= fadeAt) { if (held < 0) { held = times.length; times.push(t); } order.push(held); } else { order.push(times.length); times.push(t); } }
  await cardFonts(); job = { id: 'up', title: '正在輸出透明影片', stage: '畫出每一格', progress: 0 }; render();
  const { id } = await api('card/new', {});
  for (let n = 0; n < times.length; n++) { await sendRaw(`card/${id}/frame?n=${n}`, await toPng(fullFrame(c, times[n]))); job.progress = (n + 1) / times.length; drawJob(); }
  return watch(await api(`card/${id}/finish`, { name: cardName(), order, fps }), '正在輸出透明影片');
}
Object.assign(act, {
  cback: async (b) => { const v = b.dataset.v; if (v === 'own') { const i = $('#pick'); i.accept = 'image/*'; i.dataset.for = 'shot'; i.value = ''; i.click(); } else if (v === 'film') await filmShot(); else setCard({ back: v }); },
  cquick: (b) => setCard({ text: b.dataset.v }, true), cset: (b) => setCard({ [b.dataset.k]: b.dataset.v }), cgroup: (b) => { cardGroup = b.dataset.v; cardGrid(); }, cstyle: (b) => setCard({ style: b.dataset.v }),
  crandom: () => { let s; do s = CARDS[Math.floor(Math.random() * CARDS.length)]; while (s.id === K.style); setCard({ style: s.id }); }, ctall: () => setCard({ tall: !K.tall }),
  creset2: () => setCard({ font: '', hue: 0, out: 100, lean: 0, gap: 0, jump: 0, tall: false, x: .5, y: .5, size: CARD0.size }, true),
  cpng: async (b) => { await cardFonts(); const cv = fullFrame(K, null), full = b.dataset.v === 'full'; const png = await toPng(full ? cv : trimmed(cv)); if (window.PHONE) keepOnPhone(png, cardName() + '.png'); else saved((await sendRaw('card/png?name=' + encodeURIComponent(cardName()), png)).name); },
  cmov: async () => { try { const r = await cardMovie(); render(); saved(r.name); } catch (e) { job = null; render(); oops(e); } }
});
document.addEventListener('input', (e) => { const t = e.target; if (t.dataset.card) setCard({ [t.dataset.card]: Number(t.value) }, ['hue', 'out'].includes(t.dataset.card)); else if (t.id === 'ctext') { K.text = t.value; cardStart = performance.now() - 5000 * (K.move === 'none'); keepCard(); clearTimeout(cardThumbs.t); cardThumbs.t = setTimeout(cardThumbs, 200); } });
document.addEventListener('change', async (e) => { const t = e.target; if (t.id === 'cfade') setCard({ fade: t.checked }); else if (t.id === 'cfont') setCard({ font: t.value }, true); else if (t.id === 'pick' && t.dataset.for === 'shot' && t.files[0]) { try { shot = await createImageBitmap(t.files[0]); cardTick.key = 'x'; setCard({ back: 'own' }); } catch (x) { oops(new Error('這張圖片打不開，請用 JPG 或 PNG。')); } } });
