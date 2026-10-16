import { useEffect, useState, type ReactNode } from "react";
import { Layers, Home, LibraryBig, BookOpen, Settings, UserRound, Sword, Trees, Paintbrush } from "lucide-react";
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
import { addTreePack } from "@/data/treePack";
import { loadPaintedResourcePack } from "@/data/paintedResourcePack";
import { loadForestryBuildings } from "@/data/forestryBuildings";
import { loadForestryPeople } from "@/data/forestryPeople";
import { loadSettlementBuildings } from "@/data/settlementBuildings";
import { loadSettlementUpgrades } from "@/data/settlementUpgrades";
import { loadSettlementLayers } from "@/data/settlementLayers";
import { loadMetallurgyPack } from "@/data/metallurgyPack";
import { studioCommit } from "@/lib/studioActions";

export function WorkbenchShell({ children, dashboard = false }: { children: ReactNode; dashboard?: boolean }) {
  const ui = useWorkbench();
  const project = useStore(s => s.project), editor = useStore(s => s.editor);
  const [settingsError, setSettingsError] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearBusy, setClearBusy] = useState(false);
  const [treesBusy, setTreesBusy] = useState(false);
  const [resourcesBusy,setResourcesBusy]=useState(false);
  const [metallurgyBusy,setMetallurgyBusy]=useState(false);
  const [buildingsBusy,setBuildingsBusy]=useState(false);
  const [buildingReview,setBuildingReview]=useState(false);
  const [forestryPeopleBusy,setForestryPeopleBusy]=useState(false);
  const [settlementBusy,setSettlementBusy]=useState(false);
  const [settlementUpgradesBusy,setSettlementUpgradesBusy]=useState(false);
  const target = exportEntityFor(project, ui.activeAsset);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "F1") { e.preventDefault(); useWorkbench.setState({ helpTopic: ui.chibiPackOpen ? "chibi-pack" : editor.isExportOpen ? "export" : editor.isImportWizardOpen ? "draw" : editor.isWizardOpen ? ui.createCategory === "equipment" ? "equipment" : ui.createCategory === "environment" ? "environment" : ui.createCategory === "artwork" ? "draw" : "appearance" : dashboard ? "start" : ui.workspace }); return; }
      if (isTypingTarget(e.target) || e.repeat || editor.isWizardOpen || editor.isImportWizardOpen || editor.isExportOpen || ui.chibiPackOpen || ui.helpTopic) return;
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (e.code === "KeyN" || e.key.toLowerCase() === "n") { e.preventDefault(); beginCreation(); }
        if (e.code === "KeyS" || e.key.toLowerCase() === "s") { e.preventDefault(); void saveProjectFile(); }
      }
    };
    window.addEventListener("keydown", handler); return () => window.removeEventListener("keydown", handler);
  }, [dashboard, ui.workspace, ui.helpTopic, ui.createCategory, ui.chibiPackOpen, editor.isWizardOpen, editor.isImportWizardOpen, editor.isExportOpen]);
  const categories: { id: AssetCategory; name: string; icon: typeof UserRound }[] = [
    { id: "character", name: "Персонажи", icon: UserRound }, { id: "equipment", name: "Экипировка", icon: Sword },
    { id: "environment", name: "Окружение", icon: Trees }, { id: "artwork", name: "Рисунки", icon: Paintbrush },
  ];
  return <TooltipProvider delayDuration={300}><div className="workbench-shell">
    <aside className="global-nav" aria-label="Основная навигация">
      <div className="brand"><Layers size={24} /><span>Asset<span>Composer</span></span></div>
        <nav>
          <button disabled={metallurgyBusy} title="Кузница, угольная яма, факелы и предметы — 16 октября" onClick={async()=>{setMetallurgyBusy(true);try{const edit=await loadMetallurgyPack();studioCommit('Добавить металлургию и факелы',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить металлургию');}finally{setMetallurgyBusy(false);}}}><Paintbrush size={18}/><span>{metallurgyBusy?'Загрузка…':'Кузница и факелы'}</span></button>
          <button disabled={settlementUpgradesBusy} title="Добавить улучшения и шесть экипируемых орудий чиби" onClick={async()=>{setSettlementUpgradesBusy(true);try{const edit=await loadSettlementUpgrades();studioCommit('Добавить улучшения поселения',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить улучшения');}finally{setSettlementUpgradesBusy(false);}}}><Home size={18}/><span>{settlementUpgradesBusy?'Загрузка улучшений…':'Улучшения и предметы'}</span></button>
          <button disabled={settlementBusy} title="Семь послойных зданий: снятие крыши, передние стены; отдельные жернов и печь" onClick={async()=>{setSettlementBusy(true);try{const edit=await loadSettlementLayers();studioCommit('Добавить слои и механизмы поселения',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить слои');}finally{setSettlementBusy(false);}}}><Home size={18}/><span>Слои и механизмы</span></button>
          <button disabled={settlementBusy} title="Добавить здания поселения, дом жерновов и пекарню — пять состояний каждого" onClick={async()=>{setSettlementBusy(true);try{const edit=await loadSettlementBuildings();studioCommit('Добавить здания поселения',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить здания');}finally{setSettlementBusy(false);}}}><Home size={18}/><span>{settlementBusy?'Загрузка зданий…':'Здания поселения'}</span></button>
        <button disabled={forestryPeopleBusy} title="Добавить шесть профессий, одежду и лесные инструменты" onClick={async()=>{setForestryPeopleBusy(true);try{const edit=await loadForestryPeople();studioCommit('Добавить работников лесного хозяйства',edit);showLibrary('character');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить работников');}finally{setForestryPeopleBusy(false);}}}><UserRound size={18}/><span>{forestryPeopleBusy?'Загрузка работников…':'Лесные профессии'}</span></button>
        <button onClick={()=>setBuildingReview(true)} title="Проверить дверь, масштаб и перекрытие персонажа"><Home size={18}/><span>Вход в здание</span></button>
        <button disabled={buildingsBusy} title="Здания в масштабе взрослого чиби" onClick={async()=>{setBuildingsBusy(true);try{const edit=await loadForestryBuildings();studioCommit('Добавить лесные здания в масштабе чиби',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить здания');}finally{setBuildingsBusy(false);}}}><Home size={18}/><span>{buildingsBusy?'Загрузка зданий…':'Лесные здания'}</span></button>
        <button disabled={resourcesBusy} title="Добавить или обновить рисованный набор в стиле деревьев" onClick={async()=>{setResourcesBusy(true);try{const edit=await loadPaintedResourcePack();studioCommit('Обновить ресурсы в стиле деревьев',edit);showLibrary('environment');}catch(e){window.alert(e instanceof Error?e.message:'Не удалось загрузить ресурсы');}finally{setResourcesBusy(false);}}}><Trees size={18}/><span>{resourcesBusy?'Загрузка ресурсов…':'Костёр, ягоды, камни'}</span></button>
        <button title="Чиби-пак" onClick={() => useWorkbench.setState({ chibiPackOpen: true })}><UserRound size={18} /><span>Чиби-пак</span></button>
        <button disabled={treesBusy} title="Добавить дуб, сосну и берёзу с анимациями рубки" onClick={async()=>{setTreesBusy(true);setSettingsError('');try{const edit=await addTreePack();studioCommit('Добавить три дерева с анимациями',edit);showLibrary('environment');}catch(e){setSettingsError(e instanceof Error?e.message:'Не удалось загрузить деревья');}finally{setTreesBusy(false);}}}><Trees size={18}/><span>{treesBusy?'Загрузка деревьев…':'Три дерева'}</span></button>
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
    <Dialog open={buildingReview} onOpenChange={setBuildingReview}><DialogContent className="max-w-6xl h-[90vh] flex flex-col"><DialogTitle>Лагерь · проверка входа</DialogTitle><DialogDescription>Дверь, проход под крышей и обход здания. Тестовая сцена редактора, не изменение игры.</DialogDescription><iframe title="Взаимодействие чиби со зданием" className="w-full flex-1 border-0" src={`${import.meta.env.BASE_URL}asset-packs/forestry-buildings-v1/interaction.html`}/></DialogContent></Dialog>
    <ChibiPackDialog open={ui.chibiPackOpen} onClose={() => useWorkbench.setState({ chibiPackOpen: false })} />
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
