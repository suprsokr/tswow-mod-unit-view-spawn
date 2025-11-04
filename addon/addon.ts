import { 
    SearchRequestMessage, 
    SearchResultMessage, 
    SpawnRequestMessage, 
    SpawnResponseMessage,
    SpawnAtCursorRequestMessage,
    SpawnerSpellIDMessage,
    SEARCH_REQUEST_ID,
    SEARCH_RESULT_ID,
    SPAWN_REQUEST_ID,
    SPAWN_RESPONSE_ID,
    SPAWN_AT_CURSOR_REQUEST_ID,
    SPAWNER_SPELL_ID_MESSAGE_ID
} from "../shared/Messages";

// Import custom bit operations library for Lua 5.1 compatibility
import * as bit from "./bit";

// Import constants
import {
    CREATURE_TYPES,
    RANK_NAMES,
    UNIT_CLASS_NAMES,
    UNIT_FLAG_NAMES,
    UNIT_FLAG2_NAMES,
    FACTION_NAMES
} from "./constants";

// UI State
let mainFrame: WoWAPI.Frame | null = null;
let modelFrame: WoWAPI.DressUpModel | null = null;
let controlPanel: WoWAPI.Frame | null = null;
let scaleSlider: WoWAPI.Slider | null = null;
let searchInput: WoWAPI.EditBox | null = null;
let resultsContainer: WoWAPI.Frame | null = null;
let statsText: WoWAPI.FontString | null = null;

// Result buttons for reuse
const resultButtons: WoWAPI.Button[] = [];

// Current state
let searchResults: SearchResultMessage | null = null;
let selectedIndex: number = -1;
let currentRotation: number = 0;
let currentModelScale: number = 0.8;
let currentModelPosition = { x: 0, y: 0, z: 0 };
let spawnerSpellID: number = 0; // Received from server on login

// Scroll frame components
let scrollFrame: WoWAPI.ScrollFrame | null = null;
let scrollBar: WoWAPI.Slider | null = null;
let scrollContent: WoWAPI.Frame | null = null;

// Function to decode bitmask flags
function decodeBitmaskFlags(flagValue: number, flagNames: { [key: number]: string }): string {
    if (flagValue === 0) {
        return "None";
    }
    
    const activeFlags: string[] = [];
    for (const [mask, name] of Object.entries(flagNames)) {
        const maskNum = parseInt(mask);
        // Use bit.band() for Lua 5.1 compatibility (WoW uses Lua's bit library)
        const bitResult = bit.band(flagValue, maskNum);
        if (bitResult !== 0) {
            activeFlags.push(name);
        }
    }
    
    return activeFlags.length > 0 ? activeFlags.join(", ") : "None";
}

// Create UI on load
CreateMainUI();
RegisterSlashCommands();
RegisterMessageHandlers();

/**
 * Create the main UI frame structure
 */
function CreateMainUI() {
    // Main Frame
    mainFrame = CreateFrame("Frame", "UnitSpawnerFrame", UIParent);
    mainFrame.SetSize(820, 650);
    mainFrame.SetPoint("CENTER", 0, 0);
    mainFrame.SetMovable(true);
    mainFrame.EnableMouse(true);
    mainFrame.RegisterForDrag("LeftButton");
    mainFrame.Hide();

    // Set backdrop
    mainFrame.SetBackdrop({
        bgFile: "Interface\\DialogFrame\\UI-DialogBox-Background",
        edgeFile: "Interface\\DialogFrame\\UI-DialogBox-Border",
        tile: true,
        tileSize: 32,
        edgeSize: 32,
        insets: { left: 11, right: 12, top: 12, bottom: 11 }
    });
    mainFrame.SetBackdropColor(0, 0, 0, 0.9);

    // Make frame draggable
    mainFrame.SetScript("OnDragStart", () => mainFrame!.StartMoving());
    mainFrame.SetScript("OnDragStop", () => mainFrame!.StopMovingOrSizing());

    // Title
    const titleText = mainFrame.CreateFontString(undefined, "OVERLAY", "GameFontHighlightLarge");
    titleText.SetPoint("TOP", 0, -15);
    titleText.SetText("Unit Spawner");

    // Close Button
    const closeButton = CreateFrame("Button", undefined, mainFrame, "UIPanelCloseButton");
    closeButton.SetPoint("TOPRIGHT", -5, -5);
    closeButton.SetScript("OnClick", () => {
        mainFrame!.Hide();
    });

    // Create sub-components
    CreateSearchPanel();
    CreateResultsList();
    CreateModelPreview();
    CreateStatsPanel();
    CreateSpawnButton();
}

/**
 * Create the search panel (left side)
 */
function CreateSearchPanel() {
    if (!mainFrame) return;

    // Search label
    const searchLabel = mainFrame.CreateFontString(undefined, "OVERLAY", "GameFontNormal");
    searchLabel.SetPoint("TOPLEFT", 20, -50);
    searchLabel.SetText("Search by name:");

    // Search input box
    searchInput = CreateFrame("EditBox", "UnitSpawnerSearchBox", mainFrame, "InputBoxTemplate");
    searchInput.SetSize(200, 25);
    searchInput.SetPoint("TOPLEFT", searchLabel, "BOTTOMLEFT", 5, -5);
    searchInput.SetAutoFocus(false);
    searchInput.SetMaxLetters(50);

    // Search button
    const searchButton = CreateFrame("Button", undefined, mainFrame, "UIPanelButtonTemplate");
    searchButton.SetSize(80, 25);
    searchButton.SetPoint("LEFT", searchInput, "RIGHT", 5, 0);
    searchButton.SetText("Search");

    const performSearch = () => {
        if (!searchInput) return;
        
        let searchTerm = searchInput.GetText();
        if (!searchTerm || searchTerm.length < 2) {
            print("|cffff0000Search term must be at least 2 characters|r");
            return;
        }

        // Clear previous results
        searchResults = null;
        selectedIndex = -1;
        UpdateResultsList();

        // Send search request
        let msg = new SearchRequestMessage(searchTerm, 0, 0, -1);
        msg.write().Send();
    };

    searchButton.SetScript("OnClick", performSearch);
    searchInput.SetScript("OnEnterPressed", performSearch);
    searchInput.SetScript("OnEscapePressed", () => {
        searchInput!.ClearFocus();
    });

    // Instructions
    const instructions = mainFrame.CreateFontString(undefined, "OVERLAY", "GameFontNormalSmall");
    instructions.SetPoint("TOPLEFT", searchInput, "BOTTOMLEFT", -5, -10);
    instructions.SetText("Enter at least 2 characters to search");
    instructions.SetTextColor(0.7, 0.7, 0.7, 1);
}

/**
 * Create the results list (left-center) with proper scrolling
 */
function CreateResultsList() {
    if (!mainFrame) return;

    // Results container frame
    resultsContainer = CreateFrame("Frame", undefined, mainFrame);
    resultsContainer.SetSize(300, 420);
    resultsContainer.SetPoint("TOPLEFT", 15, -140);
    
    resultsContainer.SetBackdrop({
        bgFile: "Interface\\ChatFrame\\ChatFrameBackground",
        edgeFile: "Interface\\Tooltips\\UI-Tooltip-Border",
        tile: true,
        tileSize: 16,
        edgeSize: 16,
        insets: { left: 4, right: 4, top: 4, bottom: 4 }
    });
    resultsContainer.SetBackdropColor(0, 0, 0, 0.8);

    const listTitle = resultsContainer.CreateFontString(undefined, "OVERLAY", "GameFontNormal");
    listTitle.SetPoint("TOP", 0, -8);
    listTitle.SetText("Search Results");

    // Create ScrollFrame for proper scrolling
    scrollFrame = CreateFrame("ScrollFrame", "UnitSpawnerScrollFrame", resultsContainer);
    scrollFrame.SetPoint("TOPLEFT", 10, -30);
    scrollFrame.SetPoint("BOTTOMRIGHT", -30, 10); // Leave room for scrollbar on right
    scrollFrame.EnableMouseWheel(true);

    // Create ScrollBar with up/down buttons
    scrollBar = CreateFrame("Slider", "UnitSpawnerScrollBar", scrollFrame, "UIPanelScrollBarTemplate");
    scrollBar.SetPoint("TOPLEFT", scrollFrame, "TOPRIGHT", 0, -16);
    scrollBar.SetPoint("BOTTOMLEFT", scrollFrame, "BOTTOMRIGHT", 0, 16);
    scrollBar.SetMinMaxValues(0, 100);
    scrollBar.SetValueStep(1);
    scrollBar.SetValue(0);
    scrollBar.SetWidth(16);
    scrollBar.Hide();

    // ScrollBar background
    const scrollBg = scrollBar.CreateTexture(undefined, "BACKGROUND");
    scrollBg.SetAllPoints(scrollBar);
    scrollBg.SetTexture(0, 0, 0, 0.4);

    // Scroll content frame (child of ScrollFrame)
    scrollContent = CreateFrame("Frame", undefined, scrollFrame);
    scrollContent.SetSize(260, 400);
    scrollFrame.SetScrollChild(scrollContent);

    // Create result buttons as children of scrollContent
    const BUTTON_HEIGHT = 32;
    for (let i = 0; i < 50; i++) { // Create 50 buttons (max results)
        const btn = CreateFrame("Button", undefined, scrollContent);
        btn.SetSize(260, 30);
        btn.SetPoint("TOPLEFT", 0, -i * BUTTON_HEIGHT);

        // Background
        const bg = btn.CreateTexture(undefined, "BACKGROUND");
        bg.SetAllPoints(btn);
        bg.SetTexture(0.1, 0.1, 0.1, 0.8);

        // Selected background
        const selectedBg = btn.CreateTexture(undefined, "BACKGROUND");
        selectedBg.SetAllPoints(btn);
        selectedBg.SetTexture(0.2, 0.5, 0.8, 0.7);
        selectedBg.Hide();
        (btn as any).selectedBg = selectedBg;

        // Text
        const text = btn.CreateFontString(undefined, "OVERLAY", "GameFontNormalSmall");
        text.SetPoint("LEFT", 5, 0);
        text.SetPoint("RIGHT", -5, 0);
        text.SetJustifyH("LEFT");
        text.SetText("");
        (btn as any).text = text;

        // Highlight
        const highlight = btn.CreateTexture(undefined, "HIGHLIGHT");
        highlight.SetAllPoints(btn);
        highlight.SetTexture(0.3, 0.3, 0.3, 0.5);

        btn.SetScript("OnClick", function() {
            const index = (btn as any).index;
            if (index !== undefined && index >= 0) {
                SelectCreature(index);
            }
        });

        btn.Hide();
        resultButtons.push(btn);
    }

    // Mouse wheel scrolling
    scrollFrame.SetScript("OnMouseWheel", (self, delta) => {
        if (!scrollBar) return;
        
        const current = scrollBar.GetValue();
        const [minVal, maxVal] = scrollBar.GetMinMaxValues() as unknown as [number, number];
        
        if (delta > 0) {
            scrollBar.SetValue(Math.max(minVal, current - 20));
        } else {
            scrollBar.SetValue(Math.min(maxVal, current + 20));
        }
    });

    // ScrollBar value changed
    scrollBar.SetScript("OnValueChanged", (self, value) => {
        scrollFrame!.SetVerticalScroll(value);
    });
}

/**
 * Create the 3D model preview (right-top)
 */
function CreateModelPreview() {
    if (!mainFrame) return;

    // Model frame using DressUpModel
    modelFrame = CreateFrame("DressUpModel", "UnitSpawnerModelFrame", mainFrame);
    modelFrame.SetSize(450, 240);
    modelFrame.SetPoint("TOP", mainFrame, "TOP", 160, -80); // Adjusted for narrower frame

    const modelBg = modelFrame.CreateTexture(undefined, "BACKGROUND");
    modelBg.SetAllPoints(modelFrame);
    modelBg.SetTexture(0.05, 0.05, 0.05, 0.9);

    // Title above the model frame (not as a child of modelFrame)
    const modelTitle = mainFrame.CreateFontString(undefined, "OVERLAY", "GameFontNormal");
    modelTitle.SetPoint("BOTTOM", modelFrame, "TOP", 0, 5);
    modelTitle.SetText("3D Preview");

    // Control panel below model (for rotation and scale)
    controlPanel = CreateFrame("Frame", undefined, mainFrame);
    controlPanel.SetSize(450, 45);
    controlPanel.SetPoint("TOP", modelFrame, "BOTTOM", 0, -5);
    
    controlPanel.SetBackdrop({
        bgFile: "Interface\\ChatFrame\\ChatFrameBackground",
        edgeFile: "Interface\\Tooltips\\UI-Tooltip-Border",
        tile: true,
        tileSize: 16,
        edgeSize: 16,
        insets: { left: 4, right: 4, top: 4, bottom: 4 }
    });
    controlPanel.SetBackdropColor(0, 0, 0, 0.6);

    // Rotation buttons
    const rotateLeftBtn = CreateFrame("Button", undefined, controlPanel);
    rotateLeftBtn.SetSize(28, 28);
    rotateLeftBtn.SetPoint("LEFT", 8, 0);
    rotateLeftBtn.SetNormalTexture("Interface\\Buttons\\UI-SpellbookIcon-PrevPage-Up");
    rotateLeftBtn.SetPushedTexture("Interface\\Buttons\\UI-SpellbookIcon-PrevPage-Down");
    rotateLeftBtn.SetHighlightTexture("Interface\\Buttons\\UI-Common-MouseHilight");
    rotateLeftBtn.SetScript("OnClick", () => {
        if (modelFrame && selectedIndex >= 0) {
            currentRotation = currentRotation - 0.3;
            modelFrame.SetRotation(currentRotation);
        }
    });

    const rotateRightBtn = CreateFrame("Button", undefined, controlPanel);
    rotateRightBtn.SetSize(28, 28);
    rotateRightBtn.SetPoint("LEFT", rotateLeftBtn, "RIGHT", 4, 0);
    rotateRightBtn.SetNormalTexture("Interface\\Buttons\\UI-SpellbookIcon-NextPage-Up");
    rotateRightBtn.SetPushedTexture("Interface\\Buttons\\UI-SpellbookIcon-NextPage-Down");
    rotateRightBtn.SetHighlightTexture("Interface\\Buttons\\UI-Common-MouseHilight");
    rotateRightBtn.SetScript("OnClick", () => {
        if (modelFrame && selectedIndex >= 0) {
            currentRotation = currentRotation + 0.3;
            modelFrame.SetRotation(currentRotation);
        }
    });

    // Vertical position buttons
    const moveUpBtn = CreateFrame("Button", undefined, controlPanel);
    moveUpBtn.SetSize(28, 28);
    moveUpBtn.SetPoint("LEFT", rotateRightBtn, "RIGHT", 10, 0);
    moveUpBtn.SetNormalTexture("Interface\\ChatFrame\\UI-ChatIcon-ScrollUp-Up");
    moveUpBtn.SetPushedTexture("Interface\\ChatFrame\\UI-ChatIcon-ScrollUp-Down");
    moveUpBtn.SetHighlightTexture("Interface\\Buttons\\UI-Common-MouseHilight");
    moveUpBtn.SetScript("OnClick", () => {
        if (modelFrame && selectedIndex >= 0) {
            currentModelPosition.z = currentModelPosition.z + 0.5;
            modelFrame.SetPosition(currentModelPosition.x, currentModelPosition.y, currentModelPosition.z);
        }
    });

    const moveDownBtn = CreateFrame("Button", undefined, controlPanel);
    moveDownBtn.SetSize(28, 28);
    moveDownBtn.SetPoint("LEFT", moveUpBtn, "RIGHT", 4, 0);
    moveDownBtn.SetNormalTexture("Interface\\ChatFrame\\UI-ChatIcon-ScrollDown-Up");
    moveDownBtn.SetPushedTexture("Interface\\ChatFrame\\UI-ChatIcon-ScrollDown-Down");
    moveDownBtn.SetHighlightTexture("Interface\\Buttons\\UI-Common-MouseHilight");
    moveDownBtn.SetScript("OnClick", () => {
        if (modelFrame && selectedIndex >= 0) {
            currentModelPosition.z = currentModelPosition.z - 0.5;
            modelFrame.SetPosition(currentModelPosition.x, currentModelPosition.y, currentModelPosition.z);
        }
    });

    // Scale label
    const scaleLabel = controlPanel.CreateFontString(undefined, "OVERLAY", "GameFontNormalSmall");
    scaleLabel.SetPoint("LEFT", moveDownBtn, "RIGHT", 15, 0);
    scaleLabel.SetText("Scale:");

    // Scale slider
    scaleSlider = CreateFrame("Slider", "UnitSpawnerScaleSlider", controlPanel, "OptionsSliderTemplate");
    scaleSlider.SetPoint("LEFT", scaleLabel, "RIGHT", 8, 0);
    scaleSlider.SetSize(140, 16);
    scaleSlider.SetMinMaxValues(0.1, 3.0);
    scaleSlider.SetValue(0.8);
    scaleSlider.SetValueStep(0.1);

    // Scale value text
    const scaleValueText = (scaleSlider as any).Low || scaleSlider.CreateFontString(undefined, "ARTWORK", "GameFontHighlightSmall");
    scaleValueText.SetPoint("TOP", scaleSlider, "BOTTOM", 0, 0);
    scaleValueText.SetText("0.8x");

    scaleSlider.SetScript("OnValueChanged", (self, value) => {
        // Always update the scale setting
        currentModelScale = value;
        
        // Update value text
        scaleValueText.SetText(`${Math.floor(value * 10 + 0.5) / 10}x`);
        
        // Apply to model if a creature is selected
        if (modelFrame && selectedIndex >= 0) {
            // Workaround for DressUpModel scale bug: set to different value first
            // to force the model to update, then set to desired value
            const tempScale = value === 0.8 ? 0.99 : 0.8;
            modelFrame.SetModelScale(tempScale);
            modelFrame.SetModelScale(value);
        }
    });
}

/**
 * Create the stats display panel (right-bottom)
 */
function CreateStatsPanel() {
    if (!mainFrame) return;

    const statsFrame = CreateFrame("Frame", undefined, mainFrame);
    statsFrame.SetSize(450, 200);
    statsFrame.SetPoint("TOP", controlPanel, "BOTTOM", 0, -5);
    
    statsFrame.SetBackdrop({
        bgFile: "Interface\\ChatFrame\\ChatFrameBackground",
        edgeFile: "Interface\\Tooltips\\UI-Tooltip-Border",
        tile: true,
        tileSize: 16,
        edgeSize: 16,
        insets: { left: 4, right: 4, top: 4, bottom: 4 }
    });
    statsFrame.SetBackdropColor(0, 0, 0, 0.85);

    const statsTitle = statsFrame.CreateFontString(undefined, "OVERLAY", "GameFontNormal");
    statsTitle.SetPoint("TOP", 0, -8);
    statsTitle.SetText("Creature Information");

    // Create scroll frame for stats content
    const statsScrollFrame = CreateFrame("ScrollFrame", undefined, statsFrame);
    statsScrollFrame.SetPoint("TOPLEFT", 10, -30);
    statsScrollFrame.SetPoint("BOTTOMRIGHT", -28, 10);
    statsScrollFrame.EnableMouseWheel(true);

    // Scrollbar for stats
    const statsScrollBar = CreateFrame("Slider", undefined, statsScrollFrame, "UIPanelScrollBarTemplate");
    statsScrollBar.SetPoint("TOPLEFT", statsScrollFrame, "TOPRIGHT", 0, -16);
    statsScrollBar.SetPoint("BOTTOMLEFT", statsScrollFrame, "BOTTOMRIGHT", 0, 16);
    statsScrollBar.SetMinMaxValues(0, 100);
    statsScrollBar.SetValueStep(1);
    statsScrollBar.SetValue(0);
    statsScrollBar.SetWidth(16);
    statsScrollBar.Hide();

    // Scroll content
    const statsContent = CreateFrame("Frame", undefined, statsScrollFrame);
    statsContent.SetSize(410, 160);
    statsScrollFrame.SetScrollChild(statsContent);

    statsText = statsContent.CreateFontString(undefined, "OVERLAY", "GameFontHighlight");
    statsText.SetPoint("TOPLEFT", 0, 0);
    statsText.SetPoint("TOPRIGHT", 0, 0);
    statsText.SetJustifyH("LEFT");
    statsText.SetJustifyV("TOP");
    statsText.SetText("Select a creature to view details");

    // Mouse wheel scrolling for stats
    statsScrollFrame.SetScript("OnMouseWheel", (self, delta) => {
        const current = statsScrollBar.GetValue();
        const [minVal, maxVal] = statsScrollBar.GetMinMaxValues() as unknown as [number, number];
        
        if (delta > 0) {
            statsScrollBar.SetValue(Math.max(minVal, current - 20));
        } else {
            statsScrollBar.SetValue(Math.min(maxVal, current + 20));
        }
    });

    statsScrollBar.SetScript("OnValueChanged", (self, value) => {
        statsScrollFrame.SetVerticalScroll(value);
    });

    // Store scrollbar reference for later updates
    (statsFrame as any).scrollBar = statsScrollBar;
    (statsFrame as any).scrollContent = statsContent;
}

/**
 * Create the spawn button
 */
function CreateSpawnButton() {
    if (!mainFrame) return;

    // Spawn at Player button (left side)
    const spawnBtn = CreateFrame("Button", undefined, mainFrame, "UIPanelButtonTemplate");
    spawnBtn.SetSize(150, 30);
    spawnBtn.SetPoint("BOTTOM", -80, 15);
    spawnBtn.SetText("Spawn at Player");
    
    spawnBtn.SetScript("OnClick", () => {
        if (!searchResults || selectedIndex < 0 || selectedIndex >= searchResults.count) {
            print("|cffff0000Please select a creature first|r");
            return;
        }

        const entry = searchResults.entries[selectedIndex];
        const msg = new SpawnRequestMessage(entry);
        msg.write().Send();
    });

    // Spawn at Cursor button (right side)
    const spawnAtCursorBtn = CreateFrame("Button", undefined, mainFrame, "UIPanelButtonTemplate");
    spawnAtCursorBtn.SetSize(150, 30);
    spawnAtCursorBtn.SetPoint("BOTTOM", 80, 15);
    spawnAtCursorBtn.SetText("Spawn at Cursor");
    
    spawnAtCursorBtn.SetScript("OnClick", () => {
        if (!searchResults || selectedIndex < 0 || selectedIndex >= searchResults.count) {
            print("|cffff0000Please select a creature first|r");
            return;
        }

        if (spawnerSpellID === 0) {
            print("|cffff0000Spawner spell not loaded yet|r");
            return;
        }

        const entry = searchResults.entries[selectedIndex];
        const name = searchResults.names[selectedIndex];
        
        print(`|cff00ff00${name} (${entry}) ready to spawn at cursor|r`);
        print("|cff00ff00Cast 'Spawn Creature at Cursor' spell to place it|r");
    });
}

/**
 * Update the results list display
 */
function UpdateResultsList() {
    if (!searchResults || !scrollContent || !scrollBar) {
        // Hide all buttons
        for (let btn of resultButtons) {
            btn.Hide();
        }
        return;
    }

    const totalResults = searchResults.count;
    const BUTTON_HEIGHT = 32;

    // Update all buttons
    for (let i = 0; i < resultButtons.length; i++) {
        const btn = resultButtons[i];
        
        if (i < totalResults) {
            const entry = searchResults.entries[i];
            const name = searchResults.names[i];
            const minLevel = searchResults.minLevels[i];
            const maxLevel = searchResults.maxLevels[i];
            const rank = searchResults.ranks[i];

            // Format level display
            let levelText = minLevel === maxLevel ? `${minLevel}` : `${minLevel}-${maxLevel}`;
            
            // Format rank
            let rankText = rank > 0 ? ` (${RANK_NAMES[rank] || ""})` : "";

            // Set button text
            const text = (btn as any).text as WoWAPI.FontString;
            text.SetText(`[${levelText}] ${name}${rankText}`);

            // Store index for click handler
            (btn as any).index = i;

            // Show/hide selected background
            const selectedBg = (btn as any).selectedBg as WoWAPI.Texture;
            if (i === selectedIndex) {
                selectedBg.Show();
            } else {
                selectedBg.Hide();
            }

            btn.Show();
        } else {
            btn.Hide();
        }
    }

    // Update scroll content height based on number of results
    const contentHeight = Math.max(400, totalResults * BUTTON_HEIGHT);
    scrollContent.SetHeight(contentHeight);

    // Update scrollbar range and visibility
    const scrollFrameHeight = scrollFrame!.GetHeight();
    if (contentHeight > scrollFrameHeight) {
        // Content is taller than view, show scrollbar
        scrollBar.SetMinMaxValues(0, contentHeight - scrollFrameHeight);
        scrollBar.Show();
    } else {
        // Content fits, hide scrollbar
        scrollBar.SetValue(0);
        scrollBar.Hide();
    }
}

/**
 * Select a creature from the results
 */
function SelectCreature(index: number) {
    if (!searchResults || index < 0 || index >= searchResults.count) return;

    selectedIndex = index;
    UpdateResultsList();

    const entry = searchResults.entries[index];
    const name = searchResults.names[index];
    const subname = searchResults.subnames[index];
    const minLevel = searchResults.minLevels[index];
    const maxLevel = searchResults.maxLevels[index];
    const type = searchResults.types[index];
    const rank = searchResults.ranks[index];
    const scale = searchResults.scales[index];
    const faction = searchResults.factions[index];
    const unitClass = searchResults.unitClasses[index];
    const healthMod = searchResults.healthMods[index];
    const manaMod = searchResults.manaMods[index];
    const armorMod = searchResults.armorMods[index];
    const damageMod = searchResults.damageMods[index];
    const baseAttackTime = searchResults.baseAttackTimes[index];
    const rangeAttackTime = searchResults.rangeAttackTimes[index];
    const speedWalk = searchResults.speedWalks[index];
    const speedRun = searchResults.speedRuns[index];
    const aiName = searchResults.aiNames[index];
    const unitFlags = searchResults.unitFlags[index];
    const unitFlags2 = searchResults.unitFlags2[index];
    const spellIds = searchResults.spellIds[index] || [];
    
    // Automatically set this creature as the pending spawn for cursor casting
    // This allows the player to cast "Spawn Creature at Cursor" spell repeatedly
    if (spawnerSpellID !== 0) {
        const msg = new SpawnAtCursorRequestMessage(entry);
        msg.write().Send();
    }

    // Update model - recreate frame to avoid phantom scale bugs
    if (modelFrame) {
        // Store parent frame for recreation
        const parentFrame = mainFrame!;
        
        // Destroy old model frame
        modelFrame.Hide();
        (modelFrame as any).SetParent(null);
        modelFrame = null;
        
        // Recreate model frame from scratch
        modelFrame = CreateFrame("DressUpModel", "UnitSpawnerModelFrame", parentFrame);
        modelFrame.SetSize(450, 240);
        modelFrame.SetPoint("TOP", parentFrame, "TOP", 160, -80); // Adjusted for narrower frame
        
        const modelBg = modelFrame.CreateTexture(undefined, "BACKGROUND");
        modelBg.SetAllPoints(modelFrame);
        modelBg.SetTexture(0.05, 0.05, 0.05, 0.9);
        
        // Load new creature
        modelFrame.SetCreature(entry);
        currentRotation = 0;
        modelFrame.SetRotation(currentRotation);
        
        // Reset position to center
        currentModelPosition = { x: 0, y: 0, z: 0 };
        modelFrame.SetPosition(0, 0, 0);
        
        // Reset scale to 0.8x when switching creatures
        currentModelScale = 0.8;
        if (scaleSlider) {
            scaleSlider.SetValue(0.8);
        }
        
        // Set default scale (fresh frame, no workaround needed)
        modelFrame.SetModelScale(0.8);
    }

    // Update stats text
    if (statsText) {
        let levelText = minLevel === maxLevel ? `Level ${minLevel}` : `Level ${minLevel}-${maxLevel}`;
        let typeText = CREATURE_TYPES[type - 1] || "Unknown";
        let rankText = RANK_NAMES[rank] || "Normal";
        let classText = unitClass > 0 ? `${UNIT_CLASS_NAMES[unitClass - 1] || "Unknown"} (${unitClass})` : "None";
        let factionText = FACTION_NAMES[faction] ? `${FACTION_NAMES[faction]} (${faction})` : `${faction}`;
        
        // Format floats to 2 decimal places
        let scaleText = `${Math.floor(scale * 100 + 0.5) / 100}`;
        let healthText = `${Math.floor(healthMod * 100 + 0.5) / 100}`;
        let manaText = `${Math.floor(manaMod * 100 + 0.5) / 100}`;
        let armorText = `${Math.floor(armorMod * 100 + 0.5) / 100}`;
        let damageText = `${Math.floor(damageMod * 100 + 0.5) / 100}`;
        let walkSpeedText = `${Math.floor(speedWalk * 100 + 0.5) / 100}`;
        let runSpeedText = `${Math.floor(speedRun * 100 + 0.5) / 100}`;
        
        // Attack time in seconds
        let baseAttackSec = `${Math.floor((baseAttackTime / 1000) * 10 + 0.5) / 10}`;
        let rangeAttackSec = `${Math.floor((rangeAttackTime / 1000) * 10 + 0.5) / 10}`;

        // Build attractive, well-spaced display
        let statsDisplay = `|cffffd700${name}|r\n`;
        if (subname && subname !== "") {
            statsDisplay += `|cff999999${subname}|r\n`;
        }
        statsDisplay += `\n`;
        
        // Basic Info Section
        statsDisplay += `|cffaaddff---- Basic Information ----|r\n`;
        statsDisplay += `|cffccccccEntry:|r  ${entry}\n`;
        statsDisplay += `|cffccccccLevel:|r  ${levelText}\n`;
        statsDisplay += `|cffccccccType:|r  ${typeText}\n`;
        statsDisplay += `|cffccccccRank:|r  ${rankText}\n`;
        statsDisplay += `|cffccccccClass:|r  ${classText}\n`;
        statsDisplay += `|cffccccccFaction:|r  ${factionText}\n`;
        statsDisplay += `\n`;
        
        // Model & Movement Section
        const modelid1 = searchResults.modelIds[selectedIndex] || 0;
        const modelid2 = searchResults.modelId2s[selectedIndex] || 0;
        const modelid3 = searchResults.modelId3s[selectedIndex] || 0;
        const modelid4 = searchResults.modelId4s[selectedIndex] || 0;
        const OUTFIT_THRESHOLD = 2147483647;
        
        statsDisplay += `|cffaaddff---- Model & Movement ----|r\n`;
        statsDisplay += `|cffccccccScale:|r  ${scaleText}\n`;
        statsDisplay += `|cffccccccWalk Speed:|r  ${walkSpeedText}\n`;
        statsDisplay += `|cffccccccRun Speed:|r  ${runSpeedText}\n`;
        
        // Display all model IDs
        if (modelid1 > 0) {
            if (modelid1 > OUTFIT_THRESHOLD) {
                statsDisplay += `|cffccccccModel ID 1:|r  ${modelid1} |cffff9933(Outfit)|r\n`;
            } else {
                statsDisplay += `|cffccccccModel ID 1:|r  ${modelid1}\n`;
            }
        }
        if (modelid2 > 0) {
            if (modelid2 > OUTFIT_THRESHOLD) {
                statsDisplay += `|cffccccccModel ID 2:|r  ${modelid2} |cffff9933(Outfit)|r\n`;
            } else {
                statsDisplay += `|cffccccccModel ID 2:|r  ${modelid2}\n`;
            }
        }
        if (modelid3 > 0) {
            if (modelid3 > OUTFIT_THRESHOLD) {
                statsDisplay += `|cffccccccModel ID 3:|r  ${modelid3} |cffff9933(Outfit)|r\n`;
            } else {
                statsDisplay += `|cffccccccModel ID 3:|r  ${modelid3}\n`;
            }
        }
        if (modelid4 > 0) {
            if (modelid4 > OUTFIT_THRESHOLD) {
                statsDisplay += `|cffccccccModel ID 4:|r  ${modelid4} |cffff9933(Outfit)|r\n`;
            } else {
                statsDisplay += `|cffccccccModel ID 4:|r  ${modelid4}\n`;
            }
        }
        
        statsDisplay += `\n`;
        
        // Combat Stats Section
        statsDisplay += `|cffaaddff---- Combat Stats ----|r\n`;
        statsDisplay += `|cffccccccHealth Modifier:|r  ${healthText}x\n`;
        statsDisplay += `|cffccccccMana Modifier:|r  ${manaText}x\n`;
        statsDisplay += `|cffccccccArmor Modifier:|r  ${armorText}x\n`;
        statsDisplay += `|cffccccccDamage Modifier:|r  ${damageText}x\n`;
        statsDisplay += `\n`;
        
        // Attack Timings Section
        statsDisplay += `|cffaaddff---- Attack Timings ----|r\n`;
        statsDisplay += `|cffccccccBase Attack Time:|r  ${baseAttackSec}s\n`;
        statsDisplay += `|cffccccccRange Attack Time:|r  ${rangeAttackSec}s\n`;
        statsDisplay += `\n`;
        
        // Behavior Section
        statsDisplay += `|cffaaddff---- Behavior ----|r\n`;
        statsDisplay += `|cffccccccAI Script:|r  ${aiName || "None"}\n`;
        statsDisplay += `\n`;
        
        // Outfit Section (always display)
        const hasOutfit = searchResults.hasOutfit[selectedIndex] || false;
        const outfitArmor = searchResults.outfitArmor[selectedIndex] || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        const outfitWeapons = searchResults.outfitWeapons[selectedIndex] || [0, 0, 0];
        
        statsDisplay += `|cffaaddff---- Outfit ----|r\n`;
        
        if (hasOutfit) {
            // Armor slot labels (order matches creature_template_outfits columns)
            const armorSlotNames = ["Head", "Shoulders", "Body", "Chest", "Waist", "Legs", "Feet", "Wrists", "Hands", "Back", "Tabard"];
            
            // Display armor items
            let hasAnyArmor = false;
            for (let i = 0; i < outfitArmor.length; i++) {
                const itemId = outfitArmor[i];
                if (itemId !== 0 && itemId !== -1) {
                    hasAnyArmor = true;
                    if (itemId > 0) {
                        // Positive value = item entry
                        const itemInfo = GetItemInfo(itemId);
                        if (itemInfo) {
                            const [itemName] = itemInfo as unknown as [string];
                            statsDisplay += `|cffcccccc${armorSlotNames[i]}:|r  ${itemName || "Unknown"} (${itemId})\n`;
                        } else {
                            statsDisplay += `|cffcccccc${armorSlotNames[i]}:|r  Item ${itemId}\n`;
                        }
                    } else {
                        // Negative value = display ID
                        const displayId = Math.abs(itemId);
                        statsDisplay += `|cffcccccc${armorSlotNames[i]}:|r  Display ID: ${displayId}\n`;
                    }
                }
            }
            
            // Display weapon items
            const weaponSlotNames = ["Main Hand", "Off Hand", "Ranged"];
            let hasAnyWeapons = false;
            for (let i = 0; i < outfitWeapons.length; i++) {
                const itemId = outfitWeapons[i];
                if (itemId !== 0 && itemId !== -1) {
                    hasAnyWeapons = true;
                    if (itemId > 0) {
                        // Positive value = item entry
                        const itemInfo = GetItemInfo(itemId);
                        if (itemInfo) {
                            const [itemName] = itemInfo as unknown as [string];
                            statsDisplay += `|cffcccccc${weaponSlotNames[i]}:|r  ${itemName || "Unknown"} (${itemId})\n`;
                        } else {
                            statsDisplay += `|cffcccccc${weaponSlotNames[i]}:|r  Item ${itemId}\n`;
                        }
                    } else {
                        // Negative value = display ID
                        const displayId = Math.abs(itemId);
                        statsDisplay += `|cffcccccc${weaponSlotNames[i]}:|r  Display ID: ${displayId}\n`;
                    }
                }
            }
            
            if (!hasAnyArmor && !hasAnyWeapons) {
                statsDisplay += `|cffccccccNo equipment|r\n`;
            }
        } else {
            statsDisplay += `|cff999999Does not have custom outfit|r\n`;
        }
        
        statsDisplay += `\n`;
        
        // Flags Section
        statsDisplay += `|cffaaddff---- Flags ----|r\n`;
        const unitFlagsDecoded = decodeBitmaskFlags(unitFlags, UNIT_FLAG_NAMES);
        const unitFlags2Decoded = decodeBitmaskFlags(unitFlags2, UNIT_FLAG2_NAMES);
        statsDisplay += `|cffccccccUnit Flags:|r  ${unitFlagsDecoded} (${unitFlags})\n`;
        statsDisplay += `|cffccccccUnit Flags 2:|r  ${unitFlags2Decoded} (${unitFlags2})\n`;
        statsDisplay += `\n`;
        
        // Spells Section
        statsDisplay += `|cffaaddff---- Spells ----|r\n`;
        if (spellIds.length > 0) {
            for (let i = 0; i < spellIds.length; i++) {
                const spellId = spellIds[i];
                // GetSpellInfo returns: [name, rank, icon, cost, minRange, maxRange]
                const [spellName, spellRank] = GetSpellInfo(spellId) as unknown as [string, string];
                if (spellName) {
                    const displayName = spellRank && spellRank !== "" ? `${spellName} (${spellRank})` : spellName;
                    statsDisplay += `|cffcccccc${i + 1}.|r  ${displayName} |cff999999(${spellId})|r\n`;
                } else {
                    statsDisplay += `|cffcccccc${i + 1}.|r  |cffff0000Unknown Spell|r |cff999999(${spellId})|r\n`;
                }
            }
        } else {
            statsDisplay += `|cff999999No spells|r`;
        }

        statsText.SetText(statsDisplay);
        
        // Update scroll content height for better scrolling (estimate based on line count)
        const lineCount = statsDisplay.split('\n').length;
        const estimatedHeight = lineCount * 16; // ~16 pixels per line
        const statsContent = (statsText.GetParent() as any);
        if (statsContent) {
            statsContent.SetHeight(Math.max(200, estimatedHeight));
            
            // Update scrollbar visibility based on content height
            const scrollBar = (statsContent.GetParent()?.GetParent() as any)?.scrollBar;
            const scrollFrame = statsContent.GetParent();
            if (scrollBar && scrollFrame) {
                const scrollFrameHeight = 160; // Fixed height of scroll area
                if (estimatedHeight > scrollFrameHeight) {
                    scrollBar.SetMinMaxValues(0, estimatedHeight - scrollFrameHeight);
                    scrollBar.SetValue(0);
                    scrollBar.Show();
                } else {
                    scrollBar.SetValue(0);
                    scrollBar.Hide();
                }
            }
        }
    }
}

/**
 * Register slash commands
 */
function RegisterSlashCommands() {
    // Declare globals for slash commands
    (globalThis as any).SLASH_UNITSPAWNER1 = "/unitview";
    (globalThis as any).SLASH_UNITSPAWNER2 = "/uv";
    (globalThis as any).SLASH_UNITSPAWNER3 = "/unitspawn";
    (globalThis as any).SLASH_UNITSPAWNER4 = "/unitviewspawn";
    (globalThis as any).SLASH_UNITSPAWNER5 = "/us";
    
    (globalThis as any).SlashCmdList["UNITSPAWNER"] = () => {
        if (!mainFrame) return;
        
        if (mainFrame.IsShown()) {
            mainFrame.Hide();
        } else {
            mainFrame.Show();
        }
    };
}

/**
 * Register message handlers
 */
function RegisterMessageHandlers() {
    // Handle search results
    OnCustomPacket(SEARCH_RESULT_ID, (pkt) => {
        searchResults = new SearchResultMessage();
        searchResults.read(pkt);
        
        selectedIndex = -1;
        
        // Reset scroll position
        if (scrollBar) {
            scrollBar.SetValue(0);
        }
        
        UpdateResultsList();
        
        if (searchResults.count > 0) {
            print(`|cff00ff00Found ${searchResults.count} creature(s)|r`);
        }
    });

    // Handle spawn responses
    OnCustomPacket(SPAWN_RESPONSE_ID, (pkt) => {
        const response = new SpawnResponseMessage();
        response.read(pkt);

        if (response.isSuccess()) {
            print(`|cff00ff00${response.message}|r`);
        } else {
            print(`|cffff0000${response.message}|r`);
        }
    });

    // Handle spawner spell ID from server
    OnCustomPacket(SPAWNER_SPELL_ID_MESSAGE_ID, (pkt) => {
        const message = new SpawnerSpellIDMessage();
        message.read(pkt);
        spawnerSpellID = message.spellID;
        print(`|cff00ff00Unit Spawner ready (Spell ID: ${spawnerSpellID})|r`);
    });
}
