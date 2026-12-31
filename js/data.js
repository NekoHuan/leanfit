'use strict';
const DEFAULT_FOODS=[
{id:'sweetpotato',name:'紫地瓜',unit:'g',base:100,state:'熟重',kcal:105,protein:1.5,carbs:24,fat:.3,fav:true},
{id:'purplerice',name:'紫米飯',unit:'g',base:100,state:'熟重',kcal:150,protein:3,carbs:33,fat:.7,fav:true},
{id:'toast',name:'全麥吐司',unit:'片',base:1,state:'',kcal:85,protein:3.5,carbs:15,fat:1.2},
{id:'chicken',name:'雞胸肉',unit:'g',base:100,state:'熟重',kcal:165,protein:31,carbs:0,fat:3.6,fav:true},
{id:'tofu',name:'板豆腐',unit:'g',base:100,state:'',kcal:90,protein:9,carbs:3,fat:4.5,fav:true},
{id:'beancurd',name:'非油炸豆皮',unit:'g',base:100,state:'',kcal:180,protein:18,carbs:5,fat:10},
{id:'egg',name:'水煮蛋',unit:'顆',base:1,state:'',kcal:75,protein:6,carbs:.5,fat:5.5,fav:true},
{id:'veg',name:'蔬菜',unit:'g',base:100,state:'熟重',kcal:30,protein:2,carbs:5,fat:.3},
{id:'oil',name:'植物油',unit:'g',base:1,state:'',kcal:9,protein:0,carbs:0,fat:1},
{id:'protein',name:'蛋白素',unit:'瓢',base:1,state:'',kcal:null,protein:8,carbs:null,fat:null,fav:true,note:'每瓢蛋白質8g，完整熱量/碳水/脂肪待確認（至少32 kcal來自蛋白質）'},
{id:'creatine',name:'肌酸',unit:'g',base:1,state:'',kcal:0,protein:0,carbs:0,fat:0},
{id:'water',name:'飲用水',unit:'ml',base:100,state:'',kcal:0,protein:0,carbs:0,fat:0}];
const DEFAULT_MEALS=[
{name:'早餐',time:'08:00',items:[['protein',3],['sweetpotato',200],['egg',1]]},
{name:'健身前',time:'11:00',items:[['sweetpotato',200],['water',300]]},
{name:'健身後午餐',time:'13:00',items:[['purplerice',350],['chicken',60],['tofu',100],['egg',1],['veg',200],['oil',20]]},
{name:'晚餐',time:'19:00',items:[['chicken',50],['tofu',150],['beancurd',100],['veg',250],['oil',20]]},
{name:'宵夜',time:'21:00',items:[['protein',3]]}];
const EX=(id,zh,en,sets,reps,muscle,sub,type,alt,rest,desc,tips)=>({id,zh,en,sets,reps,muscle,sub,type,alt,rest,desc,tips});
const WORKOUTS={
A:{name:'Day A：胸肩強化',ex:[
EX('chestpress','機械式胸推','Chest Press',3,'8～12','胸部','肩前束、三頭肌','插銷式器械','槓片式胸推機',120,'坐穩、握把約胸口高度，向前推至手肘微彎再緩慢回收。','肩胛貼靠背、不要聳肩、不要鎖死手肘。'),
EX('inclinepress','上斜機械式胸推','Incline Chest Press',3,'8～12','上胸','肩前束、三頭肌','槓片式器械','低位滑輪夾胸',120,'沿上斜軌道向上前方推，回收至胸部有伸展感。','座椅讓握把對齊上胸，手腕保持中立。'),
EX('seatedrow','坐姿滑輪划船','Seated Cable Row',3,'10～12','背部','二頭肌、肩後束','滑輪器械','機械式划船',120,'胸口挺起，將把手拉向腹部，肩胛向後夾。','不要用腰後仰借力，回放保持張力。'),
EX('legpress','腿部推蹬機','Leg Press',3,'10～12','股四頭肌','臀部、腿後肌','槓片式器械','哈克深蹲機',120,'雙腳與肩同寬置於踏板，推起至膝蓋微彎。','膝蓋對齊腳尖，腰背貼緊靠墊。'),
EX('latraise','機械式側平舉','Lateral Raise Machine',3,'12～15','肩中束','斜方肌','插銷式器械','滑輪側平舉',60,'手肘微彎向兩側抬至約肩高，緩慢下放。','不要聳肩甩動，頂端停頓一下。'),
EX('triceps','滑輪三頭肌下壓','Triceps Pushdown',2,'12～15','三頭肌','','滑輪器械','機械式三頭肌伸展',60,'手肘固定身側，向下壓至手臂伸直。','身體不要前傾借力，手肘不外張。')]},
B:{name:'Day B：背部強化',ex:[
EX('latpull','寬握滑輪下拉','Lat Pulldown',3,'8～12','背闊肌','二頭肌、肩後束','滑輪器械','機械式下拉',120,'寬握把手拉向上胸，肩胛先下沉再下拉。','不要拉到頸後，不要大幅後仰。'),
EX('machinerow','機械式划船','Machine Row',3,'8～12','背部','二頭肌','插銷式器械','坐姿滑輪划船',120,'胸口貼靠墊，握把拉向身體兩側。','肩胛夾緊，回收時手臂伸直但不聳肩。'),
EX('legcurl','坐姿腿後勾機','Seated Leg Curl',3,'10～12','腿後肌','小腿','插銷式器械','趴姿腿後勾機',90,'膝關節對齊轉軸，向下勾至腿後肌收縮。','骨盆貼穩，不要用腰借力。'),
EX('shoulderpress','機械式肩推','Shoulder Press',3,'8～12','肩膀','三頭肌、斜方肌','插銷式器械','滑輪肩推',120,'握把約耳側高度，向上推至手肘微彎。','腰背貼靠，不要過度拱腰。'),
EX('biceps','機械式二頭肌彎舉','Biceps Curl Machine',3,'10～12','二頭肌','前臂','插銷式器械','低位滑輪彎舉',60,'上臂貼靠墊，彎曲手肘至頂端收縮。','肩膀不要前移，下放要慢。'),
EX('reversepec','反向蝴蝶機','Reverse Pec Deck',2,'12～15','肩後束','上背','插銷式器械','滑輪面拉',60,'面向靠墊，雙臂向兩側後方打開。','手肘微彎固定，不要聳肩。')]},
C:{name:'Day C：全身增肌',ex:[
EX('hack','哈克深蹲機','Hack Squat',3,'10～12','股四頭肌','臀部、腿後肌','槓片式器械','腿部推蹬機',120,'背貼靠墊下蹲至大腿約平行，再推起。','膝蓋對齊腳尖，腳跟不離踏板。'),
EX('pecdeck','蝴蝶夾胸機','Pec Deck Fly',3,'10～15','胸部','肩前束','插銷式器械','雙側滑輪夾胸',90,'手肘微彎，雙臂向中央夾合。','不要讓肩膀前滾，伸展不過度。'),
EX('closelat','窄握滑輪下拉','Close Grip Lat Pulldown',3,'8～12','背闊肌','二頭肌','滑輪器械','機械式下拉',120,'窄握把手拉向上腹，挺胸沉肩。','回放至背部伸展，不要聳肩。'),
EX('glute','機械式臀推','Glute Drive Machine',3,'10～12','臀大肌','腿後肌','槓片式器械','滑輪臀部後踢',120,'上背靠穩，髖部上推至身體成直線，頂端夾臀。','不要過度拱腰，下巴微收。'),
EX('cablelat','滑輪側平舉','Cable Lateral Raise',3,'每側12～15','肩中束','斜方肌','滑輪器械','機械式側平舉',60,'低位滑輪單側向外抬至肩高，左右各做。','身體保持穩定，不要側彎借力。'),
EX('crunch','腹部捲腹機','Abdominal Crunch Machine',3,'12～15','腹直肌','','插銷式器械','滑輪腹部捲腹',60,'以腹部收縮帶動軀幹捲曲，緩慢回放。','不要用手臂拉重量，吐氣收縮。')]}};
const MUSCLE_WEEK={背部:12,'腿部及臀部':12,肩膀:11,胸部:9,二頭肌:3,三頭肌:2,腹部:3};
function defaultState(){return{
 profile:{age:25,height:170,startWeight:60,startFat:14.5,bmi:20.76,goal:'精實增肌',goalWeightMin:64,goalWeightMax:66,goalFatMin:14,goalFatMax:17,months:12,perWeek:3,minutes:60,when:'工作日午休',focus:'肩膀、胸部、背部',ideal:'肩膀寬、胸肌立體、背部倒三角、手臂有線條，不追求過度壯碩',startDate:todayStr()},
 targets:{kcal:2300,protein:120,carbs:297.5,fat:70,sleepMin:7,sleepMax:9,creatine:'3～5g（選擇性）'},
 trainDays:{1:'A',3:'B',5:'C'},beginner:true,theme:'system',
 foods:JSON.parse(JSON.stringify(DEFAULT_FOODS)),personalMenu:null,
 days:{},workouts:{},body:[{date:todayStr(),weight:60,fat:14.5}],equipment:{},exerciseAlt:{}
}}
