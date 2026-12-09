/*
 * Studio UI strings in the seven FFXIV client languages.
 * Game terms follow each official client: glamour = 투영 / Mirage /
 * Projektion / ミラージュプリズム / 幻化. Keep every language's
 * meaning identical to the Korean source; add a key to all seven at once.
 */
(function () {
  "use strict";

  const LANGS = [
    { id: "ko", name: "한국어", html: "ko" },
    { id: "en", name: "English", html: "en" },
    { id: "ja", name: "日本語", html: "ja" },
    { id: "de", name: "Deutsch", html: "de" },
    { id: "fr", name: "Français", html: "fr" },
    { id: "zh", name: "简体中文", html: "zh-Hans" },
    { id: "tc", name: "繁體中文", html: "zh-Hant" },
  ];

  // key: [ko, en, ja, de, fr, zh, tc]
  const T = {
    "brand": ["투영세트", "Glamour Set", "ミラプリ・セット", "Projektionsset", "Ensemble Mirage", "幻化套装", "幻化套裝"],
    "page.title": ["투영세트 스튜디오", "Glamour Set Studio", "ミラプリ・セット Studio", "Projektionsset Studio", "Ensemble Mirage Studio", "幻化套装 Studio", "幻化套裝 Studio"],
    "save.saved": ["저장됨", "Saved", "保存済み", "Gespeichert", "Enregistré", "已保存", "已儲存"],
    "save.saving": ["저장 중", "Saving", "保存中", "Wird gespeichert", "Enregistrement…", "保存中", "儲存中"],
    "save.error": ["저장 실패", "Save failed", "保存に失敗", "Speichern fehlgeschlagen", "Échec de l’enregistrement", "保存失败", "儲存失敗"],
    "untitled": ["제목 없음", "Untitled", "無題", "Ohne Titel", "Sans titre", "无标题", "無標題"],
    "undo": ["실행 취소", "Undo", "元に戻す", "Rückgängig", "Annuler", "撤销", "復原"],
    "redo": ["다시 실행", "Redo", "やり直す", "Wiederholen", "Rétablir", "重做", "重做"],
    "theme.title": ["화면 밝기 전환", "Toggle light/dark", "明るさを切り替え", "Hell/Dunkel umschalten", "Basculer clair/sombre", "切换明暗", "切換明暗"],
    "theme.toDark": ["어두운 화면으로 전환", "Switch to dark mode", "ダークモードに切り替え", "Zum dunklen Modus wechseln", "Passer en mode sombre", "切换到深色模式", "切換到深色模式"],
    "theme.toLight": ["밝은 화면으로 전환", "Switch to light mode", "ライトモードに切り替え", "Zum hellen Modus wechseln", "Passer en mode clair", "切换到浅色模式", "切換到淺色模式"],
    "lang.label": ["화면 언어", "Interface language", "表示言語", "Sprache der Oberfläche", "Langue de l’interface", "界面语言", "介面語言"],
    "zoom": ["화면 배율", "Zoom", "表示倍率", "Zoom", "Zoom", "缩放", "縮放"],
    "zoom.out": ["축소", "Zoom out", "縮小", "Verkleinern", "Dézoomer", "缩小", "縮小"],
    "zoom.in": ["확대", "Zoom in", "拡大", "Vergrößern", "Zoomer", "放大", "放大"],
    "zoom.fitTitle": ["화면에 맞추기 (Shift+1)", "Fit to screen (Shift+1)", "画面に合わせる (Shift+1)", "An Bildschirm anpassen (Shift+1)", "Ajuster à l’écran (Maj+1)", "适应屏幕 (Shift+1)", "適應螢幕 (Shift+1)"],
    "export": ["내보내기", "Export", "書き出し", "Exportieren", "Exporter", "导出", "匯出"],
    "export.png": ["PNG 이미지 저장", "Save PNG image", "PNG画像を保存", "PNG-Bild speichern", "Enregistrer l’image PNG", "保存 PNG 图片", "儲存 PNG 圖片"],
    "export.copy": ["장비 목록 텍스트 복사", "Copy gear list as text", "装備リストをテキストでコピー", "Ausrüstungsliste als Text kopieren", "Copier la liste d’équipement en texte", "复制装备列表文本", "複製裝備列表文字"],
    "export.copyHint": ["커뮤니티 글에 붙여 넣기용", "For pasting into community posts", "コミュニティ投稿への貼り付け用", "Zum Einfügen in Community-Beiträge", "À coller dans un message de la communauté", "用于粘贴到社区帖子", "用於貼到社群貼文"],
    "export.reset": ["새 카드로 시작", "Start a new card", "新しいカードを作る", "Neue Karte beginnen", "Commencer une nouvelle carte", "新建卡片", "新建卡片"],
    "export.resetHint": ["현재 카드를 비웁니다", "Clears the current card", "現在のカードを空にします", "Leert die aktuelle Karte", "Vide la carte actuelle", "清空当前卡片", "清空目前的卡片"],
    "export.needPhoto": ["사진을 먼저 추가하세요", "Add a photo first", "先に写真を追加してください", "Zuerst ein Foto hinzufügen", "Ajoutez d’abord une photo", "请先添加照片", "請先新增照片"],
    "layers": ["레이어", "Layers", "レイヤー", "Ebenen", "Calques", "图层", "圖層"],
    "layers.target": ["편집 대상", "Editing target", "編集対象", "Bearbeitungsziel", "Élément à modifier", "编辑对象", "編輯對象"],
    "layer.card": ["카드", "Card", "カード", "Karte", "Carte", "卡片", "卡片"],
    "layer.characters": ["캐릭터", "Characters", "キャラクター", "Charaktere", "Personnages", "角色", "角色"],
    "layer.photo": ["사진", "Photo", "写真", "Foto", "Photo", "照片", "照片"],
    "layer.cutout": ["배경 제거", "Background removed", "背景削除済み", "Hintergrund entfernt", "Arrière-plan supprimé", "已去除背景", "已去除背景"],
    "layer.noPhoto": ["사진 없음", "No photo", "写真なし", "Kein Foto", "Aucune photo", "无照片", "無照片"],
    "char.add": ["캐릭터 추가", "Add character", "キャラクターを追加", "Charakter hinzufügen", "Ajouter un personnage", "添加角色", "新增角色"],
    "char.n": ["캐릭터 {n}", "Character {n}", "キャラクター {n}", "Charakter {n}", "Personnage {n}", "角色 {n}", "角色 {n}"],
    "steps": ["만드는 순서", "Steps", "作成の手順", "Schritte", "Étapes", "制作步骤", "製作步驟"],
    "step.photo": ["사진 넣기", "Add a photo", "写真を入れる", "Foto hinzufügen", "Ajouter une photo", "放入照片", "放入照片"],
    "step.cutout": ["배경 제거", "Remove background", "背景を削除", "Hintergrund entfernen", "Supprimer l’arrière-plan", "去除背景", "去除背景"],
    "step.optional": ["(선택)", "(optional)", "(任意)", "(optional)", "(facultatif)", "(可选)", "(可選)"],
    "step.gear": ["장비 등록", "Add gear", "装備を登録", "Ausrüstung eintragen", "Ajouter l’équipement", "登记装备", "登記裝備"],
    "step.export": ["PNG 내보내기", "Export PNG", "PNGを書き出す", "PNG exportieren", "Exporter en PNG", "导出 PNG", "匯出 PNG"],
    "steps.hint": ["카드 위에서 드래그해 사진 위치를, 휠로 크기를 조절합니다.", "Drag on the card to move the photo; scroll to resize it.", "カード上でドラッグすると写真の位置を、ホイールで大きさを調整できます。", "Auf der Karte ziehen, um das Foto zu verschieben; mit dem Mausrad die Größe ändern.", "Faites glisser sur la carte pour déplacer la photo ; utilisez la molette pour la redimensionner.", "在卡片上拖动可调整照片位置，滚动滚轮可调整大小。", "在卡片上拖曳可調整照片位置，捲動滾輪可調整大小。"],
    "legacy": ["이전 편집기", "Previous editor", "旧エディター", "Vorheriger Editor", "Ancien éditeur", "旧版编辑器", "舊版編輯器"],
    "stage": ["카드 미리보기", "Card preview", "カードのプレビュー", "Kartenvorschau", "Aperçu de la carte", "卡片预览", "卡片預覽"],
    "stage.aria": ["카드 미리보기. 사진을 끌어다 놓거나 클릭해 추가", "Card preview. Drop a photo or click to add one", "カードのプレビュー。写真をドラッグ＆ドロップするかクリックして追加", "Kartenvorschau. Foto hineinziehen oder klicken, um eines hinzuzufügen", "Aperçu de la carte. Déposez une photo ou cliquez pour en ajouter une", "卡片预览。拖入照片或点击添加", "卡片預覽。拖入照片或點擊新增"],
    "drop": ["여기에 놓아 사진 추가", "Drop here to add the photo", "ここにドロップして写真を追加", "Hier ablegen, um das Foto hinzuzufügen", "Déposez ici pour ajouter la photo", "拖放到此处以添加照片", "拖放到這裡以新增照片"],
    "props": ["속성", "Properties", "プロパティ", "Eigenschaften", "Propriétés", "属性", "屬性"],
    "tab.card": ["카드", "Card", "カード", "Karte", "Carte", "卡片", "卡片"],
    "tab.char": ["캐릭터", "Character", "キャラクター", "Charakter", "Personnage", "角色", "角色"],
    "char.pick": ["캐릭터 선택", "Choose character", "キャラクターを選択", "Charakter wählen", "Choisir un personnage", "选择角色", "選擇角色"],
    "template": ["템플릿", "Template", "テンプレート", "Vorlage", "Modèle", "模板", "範本"],
    "tpl.lookbook": ["룩북", "Lookbook", "ルックブック", "Lookbook", "Lookbook", "造型册", "造型冊"],
    "tpl.magazine": ["매거진", "Magazine", "マガジン", "Magazin", "Magazine", "杂志", "雜誌"],
    "tpl.studio": ["스튜디오", "Studio", "スタジオ", "Studio", "Studio", "摄影棚", "攝影棚"],
    "format": ["비율", "Aspect ratio", "比率", "Seitenverhältnis", "Format", "比例", "比例"],
    "format.aria": ["카드 비율", "Card aspect ratio", "カードの比率", "Seitenverhältnis der Karte", "Format de la carte", "卡片比例", "卡片比例"],
    "format.portrait": ["세로", "Portrait", "縦", "Hochformat", "Portrait", "竖版", "直式"],
    "format.square": ["정사각", "Square", "正方形", "Quadrat", "Carré", "方形", "方形"],
    "format.landscape": ["가로", "Landscape", "横", "Querformat", "Paysage", "横版", "橫式"],
    "text": ["텍스트", "Text", "テキスト", "Text", "Texte", "文字", "文字"],
    "field.title": ["제목", "Title", "タイトル", "Titel", "Titre", "标题", "標題"],
    "field.kicker": ["머리말", "Kicker", "キャッチ", "Dachzeile", "Surtitre", "眉题", "眉題"],
    "field.credit": ["크레딧", "Credit", "クレジット", "Credit", "Crédit", "署名", "署名"],
    "field.creditPh": ["@캐릭터 · 서버", "@Character · World", "@キャラクター · ワールド", "@Charakter · Welt", "@Personnage · Monde", "@角色 · 服务器", "@角色 · 伺服器"],
    "field.font": ["제목 서체", "Title typeface", "タイトルの書体", "Titelschrift", "Police du titre", "标题字体", "標題字體"],
    "font.sans": ["고딕", "Sans", "ゴシック", "Serifenlos", "Sans serif", "黑体", "黑體"],
    "font.serif": ["명조", "Serif", "明朝", "Serif", "Serif", "宋体", "明體"],
    "itemLang": ["아이템 이름 언어", "Item name language", "アイテム名の言語", "Sprache der Gegenstandsnamen", "Langue des noms d’objets", "物品名称语言", "物品名稱語言"],
    "itemLang.hint": ["카드에 표시할 게임 공식 아이템 이름입니다.", "Official in-game item names shown on the card.", "カードに表示するゲーム公式のアイテム名です。", "Offizielle Gegenstandsnamen aus dem Spiel, die auf der Karte erscheinen.", "Noms officiels des objets du jeu affichés sur la carte.", "卡片上显示的游戏官方物品名称。", "卡片上顯示的遊戲官方物品名稱。"],
    "tone": ["카드 바탕", "Card background", "カードの背景", "Kartenhintergrund", "Fond de la carte", "卡片背景", "卡片背景"],
    "tone.white": ["화이트", "White", "ホワイト", "Weiß", "Blanc", "白色", "白色"],
    "tone.stone": ["스톤", "Stone", "ストーン", "Stein", "Pierre", "石色", "石色"],
    "tone.black": ["블랙", "Black", "ブラック", "Schwarz", "Noir", "黑色", "黑色"],
    "display": ["표시", "Show", "表示", "Anzeigen", "Afficher", "显示", "顯示"],
    "display.gear": ["장비 목록", "Gear list", "装備リスト", "Ausrüstungsliste", "Liste d’équipement", "装备列表", "裝備列表"],
    "display.dyes": ["염료 이름", "Dye names", "染料名", "Farbstoffnamen", "Noms des teintures", "染剂名称", "染劑名稱"],
    "char.remove": ["이 캐릭터 삭제", "Delete this character", "このキャラクターを削除", "Diesen Charakter löschen", "Supprimer ce personnage", "删除此角色", "刪除此角色"],
    "char.name": ["이름", "Name", "名前", "Name", "Nom", "名字", "名字"],
    "optional": ["선택", "optional", "任意", "optional", "facultatif", "可选", "可選"],
    "char.namePh": ["카드에 표시할 이름", "Name shown on the card", "カードに表示する名前", "Name auf der Karte", "Nom affiché sur la carte", "卡片上显示的名字", "卡片上顯示的名字"],
    "photo": ["사진", "Photo", "写真", "Foto", "Photo", "照片", "照片"],
    "photo.pick": ["사진 선택", "Choose a photo", "写真を選択", "Foto auswählen", "Choisir une photo", "选择照片", "選擇照片"],
    "photo.orDrop": ["또는 카드 위로 끌어다 놓기", "or drag it onto the card", "またはカードにドラッグ＆ドロップ", "oder auf die Karte ziehen", "ou faites-la glisser sur la carte", "或拖到卡片上", "或拖到卡片上"],
    "photo.replace": ["교체", "Replace", "差し替え", "Ersetzen", "Remplacer", "替换", "替換"],
    "photo.remove": ["삭제", "Delete", "削除", "Löschen", "Supprimer", "删除", "刪除"],
    "cutout": ["배경 제거", "Remove background", "背景を削除", "Hintergrund entfernen", "Supprimer l’arrière-plan", "去除背景", "去除背景"],
    "cutout.busy": ["배경 제거 중…", "Removing background…", "背景を削除中…", "Hintergrund wird entfernt …", "Suppression de l’arrière-plan…", "正在去除背景…", "正在去除背景…"],
    "cutout.busyPct": ["배경 제거 중 · {n}%", "Removing background · {n}%", "背景を削除中 · {n}%", "Hintergrund wird entfernt · {n} %", "Suppression de l’arrière-plan · {n} %", "正在去除背景 · {n}%", "正在去除背景 · {n}%"],
    "cutout.retry": ["다시 시도", "Try again", "再試行", "Erneut versuchen", "Réessayer", "重试", "重試"],
    "cutout.use": ["사용할 이미지", "Image to use", "使用する画像", "Zu verwendendes Bild", "Image à utiliser", "使用的图片", "使用的圖片"],
    "cutout.original": ["원본", "Original", "元画像", "Original", "Original", "原图", "原圖"],
    "cutout.removed": ["배경 제거본", "Background removed", "背景削除版", "Ohne Hintergrund", "Sans arrière-plan", "去背景版", "去背版"],
    "cutout.done": ["배경을 제거했습니다. 스튜디오 템플릿에서 가장 잘 어울립니다.", "Background removed. It looks best with the Studio template.", "背景を削除しました。スタジオテンプレートと特によく合います。", "Hintergrund entfernt. Am besten wirkt das mit der Vorlage „Studio“.", "Arrière-plan supprimé. Le rendu est optimal avec le modèle Studio.", "已去除背景。与“摄影棚”模板最搭配。", "已去除背景。與「攝影棚」範本最搭配。"],
    "cutout.failed": ["배경 제거에 실패했습니다. 네트워크 연결을 확인하고 다시 시도해 주세요.", "Background removal failed. Check your connection and try again.", "背景の削除に失敗しました。ネットワーク接続を確認して、もう一度お試しください。", "Der Hintergrund konnte nicht entfernt werden. Prüfe die Verbindung und versuche es erneut.", "La suppression de l’arrière-plan a échoué. Vérifiez votre connexion et réessayez.", "去除背景失败。请检查网络连接后重试。", "去除背景失敗。請檢查網路連線後再試一次。"],
    "photo.zoom": ["확대", "Scale", "拡大", "Skalierung", "Échelle", "缩放", "縮放"],
    "photo.zoomAria": ["사진 확대", "Photo scale", "写真の拡大率", "Fotoskalierung", "Échelle de la photo", "照片缩放", "照片縮放"],
    "photo.resetPos": ["위치·확대 초기화", "Reset position and scale", "位置と拡大率をリセット", "Position und Skalierung zurücksetzen", "Réinitialiser position et échelle", "重置位置和缩放", "重設位置與縮放"],
    "gear": ["장비", "Gear", "装備", "Ausrüstung", "Équipement", "装备", "裝備"],
    "search.ph": ["아이템 이름으로 검색", "Search by item name", "アイテム名で検索", "Nach Gegenstandsnamen suchen", "Rechercher par nom d’objet", "按物品名称搜索", "依物品名稱搜尋"],
    "search.phSlot": ["{slot} 아이템 검색", "Search {slot} items", "{slot}のアイテムを検索", "Gegenstände suchen: {slot}", "Rechercher : {slot}", "搜索{slot}物品", "搜尋{slot}物品"],
    "search.aria": ["아이템 검색", "Item search", "アイテム検索", "Gegenstandssuche", "Recherche d’objets", "物品搜索", "物品搜尋"],
    "search.clearScope": ["부위 필터 해제", "Clear slot filter", "部位の絞り込みを解除", "Slot-Filter aufheben", "Retirer le filtre d’emplacement", "清除部位筛选", "清除部位篩選"],
    "search.min": ["두 글자 이상 입력하세요.", "Type at least two characters.", "2文字以上入力してください。", "Mindestens zwei Zeichen eingeben.", "Saisissez au moins deux caractères.", "请输入至少两个字符。", "請輸入至少兩個字元。"],
    "search.busy": ["검색 중…", "Searching…", "検索中…", "Suche läuft …", "Recherche…", "正在搜索…", "搜尋中…"],
    "search.none": ["‘{q}’ 검색 결과가 없습니다.", "No results for “{q}”.", "「{q}」の検索結果はありません。", "Keine Ergebnisse für „{q}“.", "Aucun résultat pour « {q} ».", "没有找到“{q}”的结果。", "找不到「{q}」的結果。"],
    "search.offline": ["검색 서버에 연결하지 못했습니다.", "Couldn’t reach the search server.", "検索サーバーに接続できませんでした。", "Der Suchserver ist nicht erreichbar.", "Impossible de joindre le serveur de recherche.", "无法连接搜索服务器。", "無法連線到搜尋伺服器。"],
    "search.manualSlot": ["직접 추가할 부위", "Slot to add manually", "手動で追加する部位", "Slot für manuelle Eingabe", "Emplacement à saisir manuellement", "手动添加的部位", "手動新增的部位"],
    "search.manual": ["직접 입력으로 추가", "Add as typed", "入力した名前で追加", "Wie eingegeben hinzufügen", "Ajouter tel quel", "按输入内容添加", "依輸入內容新增"],
    "search.manualOpen": ["직접 입력", "Enter manually", "手動で入力", "Manuell eingeben", "Saisir manuellement", "手动输入", "手動輸入"],
    "search.missing": ["찾는 아이템이 없나요?", "Can’t find your item?", "探しているアイテムがありませんか？", "Gegenstand nicht gefunden?", "Objet introuvable ?", "没有找到想要的物品？", "找不到想要的物品？"],
    "search.ilvl": ["아이템 레벨 {n}", "Item level {n}", "アイテムレベル {n}", "Gegenstandsstufe {n}", "Niveau d’objet {n}", "品级 {n}", "物品等級 {n}"],
    "slot.searchAria": ["{slot} 아이템 검색", "Search {slot} items", "{slot}のアイテムを検索", "Gegenstände suchen: {slot}", "Rechercher : {slot}", "搜索{slot}物品", "搜尋{slot}物品"],
    "slot.add": ["추가", "Add", "追加", "Hinzufügen", "Ajouter", "添加", "新增"],
    "slot.change": ["변경", "Change", "変更", "Ändern", "Modifier", "更换", "更換"],
    "slot.clear": ["비우기", "Clear", "外す", "Leeren", "Retirer", "清空", "清空"],
    "slot.dye": ["염료 {n}", "Dye {n}", "染料 {n}", "Farbstoff {n}", "Teinture {n}", "染剂 {n}", "染劑 {n}"],
    "slot.notInTc": ["번체 미출시 · 영어로 표시", "Not yet in Traditional Chinese · shown in English", "繁体字版未実装 · 英語で表示", "Noch nicht auf traditionellem Chinesisch · auf Englisch angezeigt", "Pas encore en chinois traditionnel · affiché en anglais", "繁体版未上线 · 以英文显示", "繁體版未推出 · 以英文顯示"],
    "slot.noName": ["이 언어 이름 없음", "No name in this language", "この言語の名前なし", "Kein Name in dieser Sprache", "Pas de nom dans cette langue", "无此语言名称", "無此語言名稱"],
    "toast.imageType": ["PNG, JPG, WebP 이미지만 사용할 수 있습니다.", "Only PNG, JPG and WebP images can be used.", "PNG・JPG・WebP画像のみ使用できます。", "Nur PNG-, JPG- und WebP-Bilder sind möglich.", "Seules les images PNG, JPG et WebP sont acceptées.", "仅支持 PNG、JPG、WebP 图片。", "僅支援 PNG、JPG、WebP 圖片。"],
    "toast.tooMany": ["캐릭터는 최대 {max}명까지 넣을 수 있어 {n}장은 제외했습니다.", "A card holds up to {max} characters, so {n} image(s) were left out.", "キャラクターは最大{max}人までのため、{n}枚は除外しました。", "Eine Karte fasst höchstens {max} Charaktere, daher wurden {n} Bild(er) ausgelassen.", "Une carte contient au plus {max} personnages : {n} image(s) ignorée(s).", "角色最多 {max} 名，已略过 {n} 张。", "角色最多 {max} 名，已略過 {n} 張。"],
    "toast.tooBig": ["30MB 이하 이미지를 사용해 주세요.", "Please use an image of 30 MB or less.", "30MB以下の画像を使用してください。", "Bitte ein Bild mit höchstens 30 MB verwenden.", "Utilisez une image de 30 Mo maximum.", "请使用 30MB 以下的图片。", "請使用 30MB 以下的圖片。"],
    "toast.readFail": ["이미지를 읽지 못했습니다. 다른 파일로 시도해 주세요.", "Couldn’t read the image. Try another file.", "画像を読み込めませんでした。別のファイルでお試しください。", "Das Bild konnte nicht gelesen werden. Versuche eine andere Datei.", "Impossible de lire l’image. Essayez un autre fichier.", "无法读取图片，请换一个文件重试。", "無法讀取圖片，請換一個檔案再試。"],
    "toast.renderFail": ["이미지를 만들지 못했습니다.", "Couldn’t create the image.", "画像を作成できませんでした。", "Das Bild konnte nicht erstellt werden.", "Impossible de créer l’image.", "无法生成图片。", "無法產生圖片。"],
    "toast.saved": ["PNG 저장 완료 · {size}", "PNG saved · {size}", "PNGを保存しました · {size}", "PNG gespeichert · {size}", "PNG enregistré · {size}", "PNG 已保存 · {size}", "PNG 已儲存 · {size}"],
    "toast.noGear": ["등록된 장비가 없습니다.", "No gear has been added.", "登録された装備がありません。", "Keine Ausrüstung eingetragen.", "Aucun équipement ajouté.", "尚未登记装备。", "尚未登記裝備。"],
    "toast.copied": ["장비 목록을 클립보드에 복사했습니다.", "Gear list copied to the clipboard.", "装備リストをクリップボードにコピーしました。", "Ausrüstungsliste in die Zwischenablage kopiert.", "Liste d’équipement copiée dans le presse-papiers.", "装备列表已复制到剪贴板。", "裝備列表已複製到剪貼簿。"],
    "toast.noClipboard": ["클립보드에 접근할 수 없습니다.", "Can’t access the clipboard.", "クリップボードにアクセスできません。", "Kein Zugriff auf die Zwischenablage.", "Impossible d’accéder au presse-papiers.", "无法访问剪贴板。", "無法存取剪貼簿。"],
    "toast.charRemoved": ["캐릭터를 삭제했습니다. Ctrl+Z로 되돌릴 수 있습니다.", "Character deleted. Press Ctrl+Z to undo.", "キャラクターを削除しました。Ctrl+Zで元に戻せます。", "Charakter gelöscht. Mit Strg+Z rückgängig machen.", "Personnage supprimé. Ctrl+Z pour annuler.", "已删除角色。按 Ctrl+Z 可撤销。", "已刪除角色。按 Ctrl+Z 可復原。"],
    "confirm.reset": ["현재 카드를 비우고 새로 시작할까요? (Ctrl+Z로 되돌릴 수 있습니다)", "Clear the current card and start over? (Ctrl+Z undoes this)", "現在のカードを空にして新しく始めますか？（Ctrl+Zで元に戻せます）", "Aktuelle Karte leeren und neu beginnen? (Mit Strg+Z rückgängig zu machen)", "Vider la carte actuelle et recommencer ? (Ctrl+Z pour annuler)", "要清空当前卡片并重新开始吗？（可按 Ctrl+Z 撤销）", "要清空目前的卡片並重新開始嗎？（可按 Ctrl+Z 復原）"],
    "card.addPhoto": ["캐릭터 {n} 사진 추가", "Add photo for character {n}", "キャラクター {n} の写真を追加", "Foto für Charakter {n} hinzufügen", "Ajouter la photo du personnage {n}", "添加角色 {n} 的照片", "新增角色 {n} 的照片"],
    "card.dropHint": ["클릭하거나 이미지를 끌어다 놓기", "Click or drag an image here", "クリックするか画像をドラッグ＆ドロップ", "Klicken oder ein Bild hierher ziehen", "Cliquez ou faites glisser une image", "点击或拖入图片", "點擊或拖入圖片"],
    "card.gearHint": ["장비를 등록하면 여기에 표시됩니다", "Your gear will appear here", "登録した装備がここに表示されます", "Eingetragene Ausrüstung erscheint hier", "L’équipement ajouté s’affichera ici", "登记的装备会显示在这里", "登記的裝備會顯示在這裡"],
    "doc.title": ["새로운 룩", "New Look", "新しいコーデ", "Neuer Look", "Nouveau look", "新造型", "新造型"],
  };

  const SLOT_LABELS = {
    weapon: ["무기", "Weapon", "武器", "Waffe", "Arme", "武器", "武器"],
    head: ["머리", "Head", "頭", "Kopf", "Tête", "头部", "頭部"],
    body: ["몸통", "Body", "胴", "Körper", "Torse", "身体", "身體"],
    hands: ["손", "Hands", "手", "Hände", "Mains", "手臂", "手臂"],
    legs: ["다리", "Legs", "脚", "Beine", "Jambes", "腿部", "腿部"],
    feet: ["발", "Feet", "足", "Füße", "Pieds", "脚部", "腳部"],
    earrings: ["귀걸이", "Earrings", "耳飾り", "Ohrringe", "Boucles d’oreilles", "耳饰", "耳飾"],
    necklace: ["목걸이", "Necklace", "首飾り", "Halskette", "Collier", "项链", "項鍊"],
    bracelet: ["팔찌", "Bracelet", "腕輪", "Armband", "Bracelet", "手镯", "手鐲"],
    ring: ["반지", "Ring", "指輪", "Ring", "Bague", "戒指", "戒指"],
  };

  const index = Object.fromEntries(LANGS.map((l, i) => [l.id, i]));

  function t(lang, key, vars) {
    const row = T[key];
    let s = row ? (row[index[lang] ?? 0] ?? row[0]) : key;
    if (vars) for (const k of Object.keys(vars)) s = s.split(`{${k}}`).join(String(vars[k]));
    return s;
  }
  function slotLabel(lang, slot) {
    const row = SLOT_LABELS[slot];
    return row ? row[index[lang] ?? 0] : slot;
  }
  function detect() {
    const prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "ko"];
    for (const raw of prefs) {
      const tag = String(raw).toLowerCase();
      if (/^zh-(tw|hk|mo)|^zh-hant/.test(tag)) return "tc";
      if (tag.startsWith("zh")) return "zh";
      const base = tag.split("-")[0];
      if (index[base] !== undefined) return base;
    }
    return "en";
  }

  window.StudioI18n = { LANGS, T, SLOT_LABELS, t, slotLabel, detect };
})();
