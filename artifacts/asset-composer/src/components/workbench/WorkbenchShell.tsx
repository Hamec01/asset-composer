import { useEffect, useState, type ReactNode } from "react";
import { Layers, Home, LibraryBig, BookOpen, Settings, UserRound, Sword, Trees, Paintbrush, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useStore } from "@/store";
import { useWorkbench } from "@/store/workbench";
import { Toolbar } from "@/components/toolbar/Toolbar";
import { CreateAssetWizard } from "@/components/wizard/CreateAssetWizard";
import { ImportDialog } from "./ImportDialog";
import { ExportDialog } from "@/components/export/ExportDialog";
import { HelpDialog } from "./HelpDialog";
import { beginCreation, showLibrary, switchWorkspace } from "@/lib/assetNavigation";
import { exportEntityFor, type AssetCategory } from "@/lib/assetCatalog";
import { clearProjectSessions, getRecentProjectFolderPath } from "@/lib/projectSession";
import { saveLocalCopy, saveProjectFile } from "@/lib/projectPersistence";
import { isTypingTarget } from "@/hooks/useEditorShortcuts";
import { ChibiPackDialog } from "./ChibiPackDialog";
import { SmithSwordDialog } from "./SmithSwordDialog";
import { importArtwork } from "@/lib/artworkImport";
import { addTreePack } from "@/data/treePack";
import { loadPaintedResourcePack } from "@/data/paintedResourcePack";
import { loadForestryBuildings } from "@/data/forestryBuildings";
import { loadForestryPeople } from "@/data/forestryPeople";
import { loadSettlementBuildings } from "@/data/settlementBuildings";
import { loadSettlementUpgrades } from "@/data/settlementUpgrades";
import { loadSettlementLayers } from "@/data/settlementLayers";
import { loadMetallurgyPack } from "@/data/metallurgyPack";
import { loadTerrainPack } from "@/data/terrainPack";
import { loadNatureBrush, loadNatureExpansion } from "@/data/natureExpansion";
import { loadFantasyVillage } from "@/data/fantasyVillage";
import { THEEND_GAME, THEEND_GAME_SECTIONS } from "@/data/theEndGame";
import {loadChibiWolves} from '@/data/chibiWolves';
import {loadChibiBeasts} from '@/data/chibiBeasts';
import {loadChibiDesertBeasts,CHIBI_DESERT_BEASTS} from '@/data/chibiDesertBeasts';
import {loadChibiHorses,CHIBI_HORSES} from '@/data/chibiHorses';
import {loadMountedRiders} from '@/data/chibiMounted';
import {loadMountedCompanion,supportsMountedCompanion} from '@/data/chibiMountedCompanion';
import {loadLorikSkeleton} from '@/data/lorikSkeleton';
import {loadChibiFarm,CHIBI_FARM} from '@/data/chibiFarm';
import { ensureEnvironmentAsset } from "@/lib/theEndEnvironment";
import { studioCommit } from "@/lib/studioActions";

export function WorkbenchShell({ children, dashboard = false }: { children: ReactNode; dashboard?: boolean }) {
  const ui = useWorkbench();
  const [navCollapsed, setNavCollapsed] = useState(() => {
    try { return localStorage.getItem("asset-composer-nav-collapsed") === "true"; }
    catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem("asset-composer-nav-collapsed", String(navCollapsed)); }
    catch { /* Navigation remains usable when browser storage is unavailable. */ }
  }, [navCollapsed]);
  const project = useStore(s => s.project), editor = useStore(s => s.editor);
  const [settingsError, setSettingsError] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearBusy, setClearBusy] = useState(false);
  const [treesBusy, setTreesBusy] = useState(false);
  const [resourcesBusy,setResourcesBusy]=useState(false);
  const [metallurgyBusy,setMetallurgyBusy]=useState(false);
  const [buildingsBusy,setBuildingsBusy]=useState(false);
  const [buildingReview,setBuildingReview]=useState(false);
  const [handGallery,setHandGallery]=useState(false);
  const [woundsBusy,setWoundsBusy]=useState(false);
  const [terrainBusy,setTerrainBusy]=useState(false);
  const [natureBusy,setNatureBusy]=useState(false);
  const [natureBrushBusy, setNatureBrushBusy] = useState(false);
  const [villageBusy,setVillageBusy]=useState(false);
  const [gameBusy, setGameBusy] = useState(false);
  const [terrainReview,setTerrainReview]=useState(false);
  const [forestryPeopleBusy,setForestryPeopleBusy]=useState(false);
  const [wolvesBusy,setWolvesBusy]=useState(false);
  const [desertBeastsBusy,setDesertBeastsBusy]=useState(false);
  const [horsesBusy,setHorsesBusy]=useState(false);
  const [mountedBusy,setMountedBusy]=useState(false);
  const [mountedBeast,setMountedBeast]=useState('horse_common_bay_tack');
  const [beastsBusy,setBeastsBusy]=useState(false);
  const [farmBusy,setFarmBusy]=useState(false);
  const [settlementBusy,setSettlementBusy]=useState(false);
  const [settlementUpgradesBusy,setSettlementUpgradesBusy]=useState(false);
  const target = exportEntityFor(project, ui.activeAsset);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "F1") { e.preventDefault(); useWorkbench.setState({ helpTopic: ui.chibiPackOpen ? "chibi-pack" : editor.isExportOpen ? "export" : editor.isImportWizardOpen ? "draw" : editor.isWizardOpen ? ui.createCategory === "equipment" ? "equipment" : ui.createCategory === "environment" ? "environment" : ui.createCategory === "artwork" ? "draw" : "appearance" : dashboard ? "start" : ui.workspace }); return; }
      if (isTypingTarget(e.target) || e.repeat || editor.isWizardOpen || editor.isImportWizardOpen || editor.isExportOpen || ui.chibiPackOpen || ui.smithSwordOpen || ui.helpTopic) return;
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (e.code === "KeyN" || e.key.toLowerCase() === "n") { e.preventDefault(); beginCreation(); }
        if (e.code === "KeyS" || e.key.toLowerCase() === "s") { e.preventDefault(); void saveProjectFile(); }
      }
    };
    window.addEventListener("keydown", handler); return () => window.removeEventListener("keydown", handler);
  }, [dashboard, ui.workspace, ui.helpTopic, ui.createCategory, ui.chibiPackOpen, ui.smithSwordOpen, editor.isWizardOpen, editor.isImportWizardOpen, editor.isExportOpen]);
  const categories: { id: AssetCategory; name: string; icon: typeof UserRound }[] = [
    { id: "character", name: "Персонажи", icon: UserRound }, { id: "equipment", name: "Экипировка", icon: Sword },
    { id: "environment", name: "Окружение", icon: Trees }, { id: "artwork", name: "Рисунки", icon: Paintbrush },
  ];
  async function importNatureBrush() {
    setNatureBrushBusy(true);
    try {
      studioCommit("Добавить природу для кистей", await loadNatureBrush());
      showLibrary("environment");
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Не удалось загрузить природу для кистей");
    } finally {
      setNatureBrushBusy(false);
    }
  }
  /** The game's own sprites, one section of them in the library. */
  async function showGameSprites(section: string) {
    setGameBusy(true);
    try {
      const have = new Set(useStore.getState().project.entities.map(e => e.id));
      const absent = THEEND_GAME.assets.find(a => !have.has(a.id));
      if (absent) await ensureEnvironmentAsset(absent.id);
      showLibrary("environment");
      useWorkbench.setState({ libraryQuery: section });
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Не удалось загрузить спрайты игры");
    } finally { setGameBusy(false); }
  }
  async function importWoundSheets() {
    setWoundsBusy(true);
    try {
      for (const id of [
        "wound_blood", "wound_pierce", "wound_cut", "wound_scrape",
        "bruise_face", "bruise_body", "wound_chop_face", "wound_chop_body",
        "blood_clothes_extra", "blood_face",
      ]) {
        if (useStore.getState().project.editorMeta.spriteEditorDocuments.some(doc => doc.name === id)) continue;
        const path = `${import.meta.env.BASE_URL}asset-packs/combat-wounds-v1/source/${id}.svg`;
        const response = await fetch(path);
        if (!response.ok) throw new Error(`Не удалось открыть ${id}: HTTP ${response.status}`);
        await importArtwork(new File([await response.text()], `${id}.svg`, { type: "image/svg+xml" }));
      }
      showLibrary("artwork");
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Не удалось добавить следы боя");
    } finally { setWoundsBusy(false); }
  }
  return <TooltipProvider delayDuration={300}><div className="workbench-shell">
    <aside className={`global-nav ${navCollapsed ? "is-collapsed" : "is-expanded"}`} aria-label="Основная навигация">
      <button
        type="button"
        className="nav-toggle"
        aria-label={navCollapsed ? "Развернуть меню" : "Свернуть меню"}
        title={navCollapsed ? "Развернуть меню" : "Свернуть меню"}
        aria-expanded={!navCollapsed}
        onClick={() => setNavCollapsed(value => !value)}
      >
        {navCollapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
        <span>Свернуть меню</span>
      </button>
      <div className="brand"><Layers size={24} /><span>Asset<span>Composer</span></span></div>
        <nav>
        <details className="chibi-nav" open>
          <summary><UserRound size={18}/><span>Чиби</span></summary>
          <details><summary><Trees size={18}/><span>Окружение</span></summary>
            <button onClick={() => showLibrary('environment')}><LibraryBig size={18}/><span>Объекты окружения</span></button>
            <details><summary>Природа и ландшафт</summary>
          <button disabled={natureBrushBusy} title="32 дерева, 8 кустов, 20 горных массивов и 12 декораций" onClick={importNatureBrush}>
            <Trees size={18}/><span>{natureBrushBusy ? "Загрузка природы…" : "Природа для кистей · 72"}</span>
          </button>
          <button disabled={natureBusy} title="18 деревьев, 12 кустов, 20 объектов окружения и 10 горных массивов" onClick={async()=>{setNatureBusy(true);try{const edit=await loadNatureExpansion();studioCommit('Добавить природу · 60 объектов',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить природу');}finally{setNatureBusy(false);}}}><Trees size={18}/><span>{natureBusy?'Загрузка природы…':'Природа · 60'}</span></button>
          <button disabled={terrainBusy} title="Добавить поверхности, берега, реки, холмы и горы" onClick={async()=>{setTerrainBusy(true);try{const edit=await loadTerrainPack();studioCommit('Добавить чиби-ландшафт',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить ландшафт');}finally{setTerrainBusy(false);}}}><Trees size={18}/><span>{terrainBusy?'Загрузка ландшафта…':'Ландшафт'}</span></button>
          <button onClick={()=>setTerrainReview(true)} title="Каталог поверхностей и проверка повторения"><Layers size={18}/><span>Обзор ландшафта</span></button>
        <button disabled={resourcesBusy} title="Добавить или обновить рисованный набор в стиле деревьев" onClick={async()=>{setResourcesBusy(true);try{const edit=await loadPaintedResourcePack();studioCommit('Обновить ресурсы в стиле деревьев',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить ресурсы');}finally{setResourcesBusy(false);}}}><Trees size={18}/><span>{resourcesBusy?'Загрузка ресурсов…':'Костёр, ягоды, камни'}</span></button>
        <button disabled={treesBusy} title="Добавить дуб, сосну и берёзу с анимациями рубки" onClick={async()=>{setTreesBusy(true);setSettingsError('');try{const edit=await addTreePack();studioCommit('Добавить три дерева с анимациями',edit);showLibrary('environment');}catch(e){setSettingsError(e instanceof Error?e.message:'Не удалось загрузить деревья');}finally{setTreesBusy(false);}}}><Trees size={18}/><span>{treesBusy?'Загрузка деревьев…':'Три дерева'}</span></button>
            </details>
            <details><summary>Спрайты игры · {THEEND_GAME.assets.length}</summary>
              {THEEND_GAME_SECTIONS.map(({ name, count }) => <button key={name} disabled={gameBusy} title={`Спрайты THE END: ${name}`} onClick={() => { void showGameSprites(name); }}>
                <Layers size={18}/><span>{gameBusy ? "Загрузка…" : `${name} · ${count}`}</span>
              </button>)}
            </details>
            <details><summary>Дома и поселения</summary>
          <button disabled={villageBusy} title="Фэнтезийные дома, магазины, украшения, дороги и отдельные вывески" onClick={async()=>{setVillageBusy(true);try{const edit=await loadFantasyVillage();studioCommit('Добавить дома и улицы',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить дома и улицы');}finally{setVillageBusy(false);}}}><Home size={18}/><span>{villageBusy?'Загрузка домов…':'Дома и улицы'}</span></button>
          <button disabled={metallurgyBusy} title="Кузница, угольная яма, факелы и предметы — 16 октября" onClick={async()=>{setMetallurgyBusy(true);try{const edit=await loadMetallurgyPack();studioCommit('Добавить металлургию и факелы',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить металлургию');}finally{setMetallurgyBusy(false);}}}><Paintbrush size={18}/><span>{metallurgyBusy?'Загрузка…':'Кузница и факелы'}</span></button>
          <button disabled={settlementBusy} title="Семь послойных зданий: снятие крыши, передние стены; отдельные жернов и печь" onClick={async()=>{setSettlementBusy(true);try{const edit=await loadSettlementLayers();studioCommit('Добавить слои и механизмы поселения',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить слои');}finally{setSettlementBusy(false);}}}><Home size={18}/><span>Слои и механизмы</span></button>
          <button disabled={settlementBusy} title="Добавить здания поселения, дом жерновов и пекарню — пять состояний каждого" onClick={async()=>{setSettlementBusy(true);try{const edit=await loadSettlementBuildings();studioCommit('Добавить здания поселения',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить здания');}finally{setSettlementBusy(false);}}}><Home size={18}/><span>{settlementBusy?'Загрузка зданий…':'Здания поселения'}</span></button>
        <button onClick={()=>setBuildingReview(true)} title="Проверить дверь, масштаб и перекрытие персонажа"><Home size={18}/><span>Вход в здание</span></button>
        <button disabled={buildingsBusy} title="Здания в масштабе взрослого чиби" onClick={async()=>{setBuildingsBusy(true);try{const edit=await loadForestryBuildings();studioCommit('Добавить лесные здания в масштабе чиби',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить здания');}finally{setBuildingsBusy(false);}}}><Home size={18}/><span>{buildingsBusy?'Загрузка зданий…':'Лесные здания'}</span></button>
            </details>
          </details>
          <details><summary><UserRound size={18}/><span>Персонажи</span></summary>
            <button onClick={() => showLibrary('character')}><LibraryBig size={18}/><span>Библиотека персонажей</span></button>
        <button disabled={forestryPeopleBusy} title="Добавить шесть профессий, одежду и лесные инструменты" onClick={async()=>{setForestryPeopleBusy(true);try{const edit=await loadForestryPeople();studioCommit('Добавить работников лесного хозяйства',edit);showLibrary('character');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить работников');}finally{setForestryPeopleBusy(false);}}}><UserRound size={18}/><span>{forestryPeopleBusy?'Загрузка работников…':'Лесные профессии'}</span></button>
        <button title="Чиби-пак" onClick={() => useWorkbench.setState({ chibiPackOpen: true })}><UserRound size={18} /><span>Чиби-пак</span></button>
        <button disabled={wolvesBusy} title="Чёрный, белый и серый волк: стояние, шаг, бег, сон, атака, защита, вой, смерть, боль и еда" onClick={async()=>{setWolvesBusy(true);try{studioCommit('Добавить волков чиби',await loadChibiWolves());showLibrary('character');useWorkbench.setState({libraryQuery:'Волк'});}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить волков');}finally{setWolvesBusy(false);}}}><UserRound size={18}/><span>{wolvesBusy?'Загрузка волков…':'Волки · чиби'}</span></button>
        <button disabled={beastsBusy} title="Новые дикие звери с покадровыми действиями вправо и влево" onClick={async()=>{setBeastsBusy(true);try{studioCommit('Добавить диких зверей чиби',await loadChibiBeasts());showLibrary('character');useWorkbench.setState({libraryQuery:''});}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить зверей');}finally{setBeastsBusy(false);}}}><UserRound size={18}/><span>{beastsBusy?'Загрузка зверей…':'Звери · чиби'}</span></button>
        <button disabled={desertBeastsBusy} title="Живность пустыни Тел’фарена: гадюка, кобра, два скорпиона, ящерица и варан RIGHT/LEFT" onClick={async()=>{setDesertBeastsBusy(true);try{studioCommit('Добавить живность пустыни Тел’фарена',await loadChibiDesertBeasts());showLibrary('character');useWorkbench.setState({libraryQuery:''});}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить живность пустыни');}finally{setDesertBeastsBusy(false);}}}><UserRound size={18}/><span>{desertBeastsBusy?'Загрузка пустынных…':`Живность пустыни · ${CHIBI_DESERT_BEASTS.species.length}`}</span></button>
        <button disabled={horsesBusy} title="Все породы лошадей, 4 масти, осёл, вьюки и 3 уровня конской брони с костями седла и повода" onClick={async()=>{setHorsesBusy(true);try{studioCommit('Добавить лошадей и конскую броню',await loadChibiHorses());showLibrary('character');useWorkbench.setState({libraryQuery:''});}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить лошадей');}finally{setHorsesBusy(false);}}}><UserRound size={18}/><span>{horsesBusy?'Загрузка лошадей…':`Лошади и броня · ${CHIBI_HORSES.species.length}`}</span></button>
        <button disabled={mountedBusy} title="Скелет Милесаны из частей, два разлёта и две отдельно атакующие руки" onClick={async()=>{setMountedBusy(true);try{studioCommit('Добавить скелета Милесаны',await loadLorikSkeleton());showLibrary('character');useWorkbench.setState({libraryQuery:'Милесана'});}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить скелета');}finally{setMountedBusy(false);}}}><UserRound size={18}/><span>Скелет Милесаны · квест Лорика</span></button>
        <select aria-label="Конь для всадника" value={mountedBeast} onChange={e=>setMountedBeast(e.target.value)}>{CHIBI_HORSES.species.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <button disabled={mountedBusy||!supportsMountedCompanion(mountedBeast)} title="Напарник сидит вплотную за героем и держится за пояс. Нужен взрослый конь с готовыми точками посадки." onClick={async()=>{setMountedBusy(true);try{studioCommit('Добавить напарника верхом',await loadMountedCompanion(mountedBeast));showLibrary('character');useWorkbench.setState({libraryQuery:'Вдвоём верхом'});}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить пару');}finally{setMountedBusy(false);}}}><UserRound size={18}/><span>Вдвоём верхом</span></button>
        <button disabled={mountedBusy} title="Живая посадка: шаг, рысь, галоп, прыжок; копьё, лук, меч, топор, булава и щит" onClick={async()=>{setMountedBusy(true);try{studioCommit('Добавить всадников и верховой бой',await loadMountedRiders(mountedBeast));showLibrary('character');useWorkbench.setState({libraryQuery:'Верхом'});}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить всадников');}finally{setMountedBusy(false);}}}><UserRound size={18}/><span>{mountedBusy?'Загрузка всадников…':'Всадник и верховой бой'}</span></button>
        <button disabled={farmBusy} title="Домашние животные: ходьба, бег, еда, сон, смерть и реакции RIGHT/LEFT" onClick={async()=>{setFarmBusy(true);try{studioCommit('Добавить домашних животных',await loadChibiFarm());showLibrary('character');useWorkbench.setState({libraryQuery:''});}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить домашних животных');}finally{setFarmBusy(false);}}}><UserRound size={18}/><span>{farmBusy?'Загрузка животных…':`Домашние животные · ${CHIBI_FARM.species.length}`}</span></button>
        <button title="Жесты кистей для чиби, шесть палитр и оба направления" onClick={() => setHandGallery(true)}><Paintbrush size={18} /><span>Ладони и жесты · 96</span></button>
        <button disabled={woundsBusy} title="Десять редактируемых листов, по шесть следов боя в каждом" onClick={() => { void importWoundSheets(); }}><Paintbrush size={18} /><span>{woundsBusy ? "Загрузка следов…" : "Следы боя · 60"}</span></button>
          </details>
          <details><summary><Sword size={18}/><span>Предметы</span></summary>
            <button onClick={() => showLibrary('equipment')}><LibraryBig size={18}/><span>Библиотека предметов</span></button>
            <button title="Клинок, гарда и рукоять: размер и цвет каждой детали" onClick={() => useWorkbench.setState({ smithSwordOpen: true })}><Sword size={18}/><span>Меч из деталей</span></button>
          <button disabled={settlementUpgradesBusy} title="Добавить улучшения и шесть экипируемых орудий чиби" onClick={async()=>{setSettlementUpgradesBusy(true);try{const edit=await loadSettlementUpgrades();studioCommit('Добавить улучшения поселения',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить улучшения');}finally{setSettlementUpgradesBusy(false);}}}><Home size={18}/><span>{settlementUpgradesBusy?'Загрузка улучшений…':'Улучшения и предметы'}</span></button>
          </details>
          <details><summary><Paintbrush size={18}/><span>Иконки</span></summary>
            <button onClick={() => showLibrary('artwork')}><LibraryBig size={18}/><span>Библиотека рисунков</span></button>
            <button onClick={() => beginCreation('artwork')}><Paintbrush size={18}/><span>Создать иконку</span></button>
          </details>
        </details>
        {settingsError && <p role="alert">{settingsError}</p>}
        <button title="Главная" aria-label="Главная" className={dashboard ? "active" : ""} aria-current={dashboard ? "page" : undefined} data-testid="toolbar-back-dashboard" onClick={() => { void saveLocalCopy(); useStore.getState().setPlaybackPlaying(false); useStore.getState().setAppState("dashboard"); }}><Home size={18} /><span>Главная</span></button>
        <button title="Библиотека" aria-label="Библиотека" className={!dashboard && ui.screen === "library" && ui.libraryCategory === "all" ? "active" : ""} onClick={() => showLibrary()}><LibraryBig size={18} /><span>Библиотека</span></button>
        <p className="nav-caption">ОБЪЕКТЫ ПРОЕКТА</p>
        {categories.map(({ id, name, icon: Icon }) => <button key={id} title={name} aria-label={name} className={!dashboard && ui.screen === "library" && ui.libraryCategory === id ? "active" : ""} onClick={() => showLibrary(id)}><Icon size={18} /><span>{name}</span></button>)}
      </nav>
      <div className="nav-bottom"><button title="Инструкция и FAQ" aria-label="Инструкция и FAQ" onClick={() => useWorkbench.setState({ helpTopic: "start" })}><BookOpen size={18} /><span>Инструкция и FAQ</span></button><button title="Настройки" aria-label="Настройки" onClick={() => useWorkbench.setState({ settingsOpen: true })}><Settings size={18} /><span>Настройки</span></button><p>Локальный редактор 2D-ассетов</p></div>
    </aside>
    <div className="workbench-main"><Toolbar /><main className="workbench-content">{children}</main></div>
    <CreateAssetWizard /><HelpDialog />
    <Dialog open={terrainReview} onOpenChange={setTerrainReview}><DialogContent className="max-w-6xl h-[90vh] flex flex-col"><DialogTitle>Чиби-ландшафт · 56 элементов</DialogTitle><DialogDescription>Поверхности, берега, реки и рельеф. Первая художественная партия; швы ещё требуют подгонки.</DialogDescription><iframe title="Каталог ландшафта" className="w-full flex-1 border-0" src={`${import.meta.env.BASE_URL}asset-packs/terrain-pack-v1/index.html`}/></DialogContent></Dialog>
    <Dialog open={buildingReview} onOpenChange={setBuildingReview}><DialogContent className="max-w-6xl h-[90vh] flex flex-col"><DialogTitle>Лагерь · проверка входа</DialogTitle><DialogDescription>Дверь, проход под крышей и обход здания. Тестовая сцена редактора, не изменение игры.</DialogDescription><iframe title="Взаимодействие чиби со зданием" className="w-full flex-1 border-0" src={`${import.meta.env.BASE_URL}asset-packs/forestry-buildings-v1/interaction.html`}/></DialogContent></Dialog>
    <Dialog open={handGallery} onOpenChange={setHandGallery}><DialogContent className="max-w-6xl h-[90vh] flex flex-col"><DialogTitle>Ладони и жесты чиби</DialogTitle><DialogDescription>Восемь жестов, четыре цвета кожи, тканевая и кожаная перчатки, стальная рукавица. Показаны оба направления.</DialogDescription><iframe title="Спрайты ладоней чиби" className="w-full flex-1 border-0" src={`${import.meta.env.BASE_URL}asset-packs/chibi-hands-v1/index.html`}/></DialogContent></Dialog>
    <ChibiPackDialog open={ui.chibiPackOpen} onClose={() => useWorkbench.setState({ chibiPackOpen: false })} />
    <SmithSwordDialog open={ui.smithSwordOpen} onClose={() => useWorkbench.setState({ smithSwordOpen: false })} />
    <ImportDialog />
    {target ? <ExportDialog entityId={target.id} objectName={ui.activeAsset?.kind === "item" && !project.editorMeta.spriteEditorDocuments.some(d => d.studioEntityId === target.id) ? project.items.find(i => i.id === ui.activeAsset?.id)?.name : undefined} /> : <Dialog open={editor.isExportOpen} onOpenChange={v => { if (!v) useStore.getState().closeExport(); }}><DialogContent><DialogTitle>Что можно экспортировать?</DialogTitle><DialogDescription>Экспорт создаёт изображения и данные выбранного объекта. Сохранение проекта доступно для всех рисунков.</DialogDescription><p>{ui.activeAsset?.kind === "item" ? "Наденьте предмет на персонажа в разделе «Подгонка к персонажу». Экспорт будет содержать персонажа с этим предметом. Для объекта окружения можно создать собственный скелет." : "Откройте персонажа либо создайте скелет рисунка в разделе «Скелет». Достаточно одной корневой кости для экспорта неподвижного рисунка."}</p><div className="dialog-actions"><button className="action-primary" onClick={() => { useStore.getState().closeExport(); if (ui.activeAsset) switchWorkspace(ui.activeAsset.kind === "item" && !project.items.find(i => i.id === ui.activeAsset?.id)?.tags.some(t => t.startsWith("world_")) ? "fit" : "rig"); else showLibrary(); }}>Перейти к объекту</button><button className="action-secondary" onClick={() => { void saveProjectFile(); }}>Сохранить проект</button><button onClick={() => useWorkbench.setState({ helpTopic: "export" })}>Инструкция по экспорту</button></div></DialogContent></Dialog>}
    <Dialog open={ui.settingsOpen} onOpenChange={v => { useWorkbench.setState({ settingsOpen: v }); setConfirmClear(false); }}><DialogContent><DialogTitle>Настройки проекта</DialogTitle><DialogDescription>Хранилище, переносимые файлы и общие настройки.</DialogDescription>
      <p className="context-note">Локальная копия сохраняется автоматически. Файл на диске обновляется кнопкой «Сохранить».</p>
      <p>Папка проекта: {getRecentProjectFolderPath(project.id) ?? "не выбрана"}</p>
      {window.assetComposerProjects && <button className="action-secondary" onClick={async () => { const picked = await window.assetComposerProjects?.pickProjectFolder(); if (picked) await saveProjectFile(picked.folderPath); }}>Выбрать папку проекта</button>}
      <button className="action-secondary" onClick={() => { void saveProjectFile(undefined, true); }}>Скачать переносимый JSON</button>
      <label className="field-label">Стиль всех персонажей<select value={project.entities[0]?.styleSetId ?? project.styleSets[0]?.id ?? ""} onChange={e => useStore.getState().setProjectStyleSet(e.target.value)}>{project.styleSets.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
      <details className="danger-zone"><summary>Очистка локальных проектов</summary><p>Удаляет локальные проекты и рисунки. Файлы на диске остаются. Сначала скачайте переносимый JSON.</p>{!confirmClear ? <button className="action-secondary" onClick={() => setConfirmClear(true)}>Очистить рабочую область…</button> : <div className="space-y-2"><p>Подтвердите удаление всех локальных проектов.</p><button className="action-danger" disabled={clearBusy} data-testid="confirm-reset-workspace" onClick={async () => { setClearBusy(true); try { await clearProjectSessions(); useStore.getState().setAppState("dashboard"); useStore.getState().newProject(); useWorkbench.setState({ activeAsset: null, contexts: {}, screen: "library", settingsOpen: false }); useStore.getState().setAppState("dashboard"); } catch (e) { setSettingsError(e instanceof Error ? e.message : "Не удалось очистить проекты."); } finally { setClearBusy(false); } }}>Удалить локальные проекты</button><button className="action-secondary" onClick={() => setConfirmClear(false)}>Отмена</button></div>}</details>
      {settingsError && <p role="alert">{settingsError}</p>}
    </DialogContent></Dialog>
  </div></TooltipProvider>;
}
