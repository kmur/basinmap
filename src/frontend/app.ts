import {
  ApiConfigResponse,
  ApiHealthResponse,
  ApprovedOverlayFeatureCollection,
  BasinScalarProperties,
  BasinShardPayload,
  GeoJsonFeature,
  OccurrenceProperties,
  ReleaseManifest,
  basinShardPath,
  deduplicateApprovedOverlay,
  layerPartitions,
  parsePmtilesHeaderBytes,
  resolveDataUrl,
} from "./types.js";
import { handleMapClickForContrib, initContributions, signedInRole } from "./contrib.js";
import {
  commonNames,
  BASEMAPS,
  DEFAULT_BASEMAP,
  DatasetEntry,
  groupDatasets,
  GLYPHS_URL,
  KeyEntry,
  LETTER_FONT,
  SpeciesRow,
  TaxonEntry,
  assignSpeciesKey,
  assignGenusKey,
  MAX_KEY_SPECIES,
  assignSpeciesKeyHere,
  keyColouring,
  severalGenera,
  OTHER_SPECIES_COLOR,
  keyGenera,
  basemapLayers,
  basemapSources,
  buildTaxonEntries,
  colorExpression,
  groupBySpecies,
  letterExpression,
  normalizeCatalog,
  pickDataset,
  searchTaxa,
  selectionBounds,
  mainRecordsBounds,
  regionFitBounds,
  selectionFilter,
  synonymsByKey,
  environmentLabels,
  indexGroup,
  speciesLinks,
  bhlNameUrl,
  isHybrid,
  bestSynonyms,
} from "./explore.js";
import { publishedInFor, publishedInHtml, publishedInText, publishedInUrl } from "./speciesrefs.js";
import {
  Bands,
  CLIMATE_ABOUT,
  CLIMATE_SOURCE,
  MONTH_NAMES,
  MONTHLY_METRICS,
  SEASON_DEFAULTS,
  bandsFromValues,
  currentMonthIndex,
  monthlyExpression,
  monthlyLevels,
  monthlyMetricById,
  monthlyTableHtml,
  monthlyValues,
  oneMonthValues,
  TROPICAL_BANDS,
  TROPICAL_SPLIT_C,
  seasonBands,
  seasonExpression,
  seasonFromMonths,
  seasonsText,
} from "./climate.js";
import {
  GIBS_ATTRIBUTION,
  GIBS_CREDIT,
  GIBS_MAXZOOM,
  OPACITY_LAYERS,
  TERRAIN_ATTRIBUTION,
  TERRAIN_CREDIT,
  TERRAIN_EXAGGERATION,
  TERRAIN_MAXZOOM,
  TERRAIN_TILES,
  addDays,
  candidateDates,
  colouriseTerrarium,
  decodeTerrarium,
  defaultOpacity,
  gibsTiles,
  hillshadePaint,
  isoDate,
  parseOpacity,
  terrainTileUrl,
  tilePixel,
  validImageryDate,
} from "./relief.js";
import { FullReport, fullReportHtml, parseReportLink, reportLink, reportSlug } from "./fullreport.js";
import { BasinSnapshot, basinSnapshot, compareRows, compareText, summaryText } from "./compare.js";
import { type Fauna, type FaunaScope, faunaHtml, faunaRows, similarityNote } from "./similarity.js"; // 2026-12-24
import { emptyNoteHtml } from "./emptynote.js"; // 2026-12-26
import { FAIRLY, completeness, completenessHtml, completenessMethod, completenessText, type Completeness } from "./completeness.js"; // 2026-12-24
import { ALL_FISHES, FISH_NARROW, FISH_PRIORITY, FISH_STUDIED, countsOneMap, opensOnAllFishes, overEveryMap, parseRichness, parseStudy, richnessExpression, type Richness } from "./richness.js"; // 2026-12-24
import { parsePlaceCounts, placeUrl } from "./allplaces.js"; // 2026-12-27
import { ViewState, encodeView, hasView, opacityDiff, parseView } from "./viewstate.js";
import { addNetwork, bucketOf, riverSystem, traceBounds, traceDown, traceExpression, traceSummary, traceUp } from "./network.js";
import { apartHtml, doubtfulInBasin, doubtfulInPlace, againIn, introducedShare, regionsHere, setApart } from "./placedoubt.js";
import { PER_MAP, otherHits, otherLink, rankHits, shouldSearchOthers, sureHit, withGuesses } from "./crosssearch.js";
import { guessSpecies } from "./oldpairs.js"; // 2026-12-26
import { codeNote, codesOf } from "./fishcodes.js"; // 2026-12-26: "L46"
import { SENSITIVE_ABOUT, sensitiveBadgeHtml, sensitiveByName, sensitiveInfo, sensitiveText, nearestZoom, NEAREST, NEAREST_ABOUT } from "./sensitive.js";
import { animalOf } from "./terms.js";
import { citesBadgeHtml, citesLineHtml, citesOf } from "./cites.js";
import { companions, gbifAround, strayInCountry, toCheckHtml, withFar } from "./recordquality.js";
import { keysForName, rangeQuestion, rangeStatus } from "./rangecheck.js";
import { BIN_RADIUS, DOT_OUTLINE, GROUP_BIN_RADIUS, ONE_DOT_COLOUR, OTHER_GROUP_COLOUR, SMALL_ON_TOP, autoDotMode, colourGroups, colourSignature, countFeatures, defaultDotMode, dotNoun, groupColourExpression, groupFilter, keyIndex, labelColourExpression, labelFilter, speciesGroups } from "./dotcolor.js";
import { heroHtml, heroPhoto, photoHtml, photosFromOccurrence, photosFromSearch } from "./photos.js";
import { openPhotoViewer } from "./photoviewer.js";
import { figureMapClick, figureState } from "./figurepanel.js";
import { locWords, matchPlaces, pickShards, shardUrl, suggestPlaces } from "./locsearch.js";
import { CONFIDENCE_ABOUT, confidenceBadgeHtml, confidenceOf } from "./confidence.js";
import { revealPanel, roomForReport, setupPanels } from "./panels.js";
import { ATLAS } from "./atlasnumbers.js";
import { dayInWords, roughly } from "./frontcards.js";
import { HABITAT_NOTE, basinTiles, compositionHtml, habitatSentence, habitatTiles, speciesSentence, tilesHtml, togetherHtml } from "./glance.js"; // 2026-12-26
import { askTaxa } from "./asktaxa.js"; // 2026-12-26
import { EXTENSION_URL, SCREEN_EXAMPLE, SPECIES_EXAMPLE, TOOL_KEY, asksForMenu, toolOfAddress, toolStep, waitingText, waitingTool, type ToolId } from "./tools.js";
import { drawTools, showTools } from "./toolsmenu.js"; // 2026-12-28
import { sparkbarHtml, sparkSeriesFor } from "./sparkbar.js";
import { jumpLinks, reportIdentity } from "./jumplinks.js";
import { isLivebearer, keepGroupBins, keptRelatives, withoutLivebearersText, keepNames, keepRecords, livebearersOf, type Livebearers } from "./livebearers.js";
import { yearRange, buildFilterChips, chipKey, chipsHtml, withoutRecordFilter, type FilterChip } from "./filterchips.js";
import { leftOutHtml } from "./leftout.js";
import { citationBibtex, citationOfAll, citationRis, citationText, csvSource } from "./citation.js";
import { MOST, pageOf as compareUrl } from "./sidebyside.js";
import { breakdownHtml } from "./breakdown.js";
import { SHEET_MAX_WIDTH, sheetHeights, sheetOnNewDetails, snapSheet, tapSheet } from "./sheet.js";
import type { SheetState } from "./sheet.js";
import { browsePlaces, combineCountries, combinedCsv, countriesTitle, filterByMode, isStateCode, mergePlaces, otherMapSummary, parseCountryCodes, placeInSentence, placeExpression, placeMinZoom, resolveOverlap, speciesStates, statesOf } from "./countrymulti.js";
import { INSTANCE_ID, embedTitleText, EMBED_API_VERSION, EMBED_DEFAULT_HEIGHT, EMBED_HEIGHTS, basinMessage, compactEmbedUrl, embedCaption, embedCode, embedUrl, fullMapUrl, hasLayerControls, hostOffersFullMap, hostOffersReports, hostSaysInOverlay, isCompactEmbed, isInOverlay, isSiteOrigin, onSite, openFullLabels, openReportMessage, reportOfLink, siteBase, withCaption, withLayerControls, parseEmbedCommand, wordpressShortcode, PHPBB_BBCODES, phpbbNameCode, phpbbViewCode } from "./embed.js";
import { ecoregionLabelPoints, feowAbout, feowName } from "./feow.js";
import { LAYER_HINTS, pickerHtml, swatchCss } from "./layerpicker.js";
import type { PickerGroup } from "./layerpicker.js";
import { lookChanged, parseSnapshot, roundCamera, SNAPSHOT_LAYERS, SNAPSHOT_SCHEMA } from "./viewsnapshot.js";
import { IMAGE_SCHEMA, EXPORT_MAX_PIXELS, EXPORT_MAX_SIDE, blockingStatus, exportFits, isGlyphError, parseExportRequest } from "./imageexport.js";
import type { ViewSnapshot } from "./viewsnapshot.js";
import { type HostOverlay, HOST_LAYER, OVERLAY_CAPABILITIES, POINTS_LAYER, selectionLayerIds, suspendHostPointSpread, hostPointEditActive, bindHostOverlay, createPointLayer, overlayParentOrigin, parsePointsFile, pointLayerHit, pointsFileHost, styleUsable } from "./embed-overlay.js";
import type { PointLayer } from "./embed-overlay.js";
import { BUILD_ID } from "./buildid.js";
import { MAP_READY_LIMIT_MS, OUT_OF_SIGHT_LOOKS, START_LIMIT_MS, STYLE_LIMIT_MS, VIEW_DRAWN_LIMIT_MS, startVisibleClock } from "./visibletime.js";
import type { HostOverlayTaxon } from "./embed-overlay.js";
import type { DotGroup } from "./dotcolor.js";
import { availableFeatured, currentFeatured, featuredQuery } from "./featured.js";
import { HOST_ANSWER_MS, fullscreenPlan } from "./fullscreen.js";
import { HIDE_ALL, baseLevelParts, baseShardPath, excludeMapBasins, isBaseBasin, manifestBase } from "./basemerge.js";
import { activeStopsExpr, routeGeoJSON } from "./storyroute.js";
import { STORY_PICTURES } from "./storypictures.js";
import { FEATURED_STORIES, STORY_GROUPS, fillStep, storyById, storyItem, storyLede, STORY_SHAPES, storyZoom, storyPlayUrl, storyRoute, storyScript } from "./storydata.js";
import { afterDrawing, arrange, capital, mapHits, markBest, placeItems, safeUrl, searchKeyHint, speciesItems, storyHits, wantsWatersheds, watershedItems, withGenusPages } from "./globalsearch.js";
import { inatLinks, inatQueryUrl, inatTaxonUrl, pickInatTaxon } from "./inatlink.js";
import { detailsHeading, referenceLayerNames, type ReferenceLayersShown } from "./exportlabels.js";
import { RIVERS_ATTRIBUTION, RIVER_TEMP_CREDIT, RIVER_BLUE, RIVER_TEMP_COLOR, RIVER_WIDTH, riverPopupHtml, riversTilesPath } from "./rivers.js";
import { LAKES_ATTRIBUTION, lakePopupHtml, lakesTilesPath } from "./lakes.js";
import { SPRINGS_ATTRIBUTION, basinSprings, basinSpringsLine, nearSpringNote, nearestSpring, springPopupHtml, springsGeojson, validSprings, type SpringsDoc } from "./springs.js";
import { pageHits } from "./sitepages.js";
import type { GsItem } from "./globalsearch.js";
import { findFiltered, mayBeFiltered, placePageUrl, placesReader, regionInSentence, regionNamed, type Found, type Sources } from "./groupplace.js"; // 2026-12-25: "cichlids in Mexico"
import type { UiAction } from "./storydata.js";
import { TOUR_SEEN_KEY, TOUR_STEPS, activeSteps, placePopover, shouldOfferTour } from "./tour.js";
import { assignLevel } from "./basinassign.js";
import { cellOfDot, speciesInCell, spotRange } from "./dotspecies.js"; // 2026-12-27
import { addToLocalities, connectLocalities, initLocalities, localitiesEntriesChanged, localitiesLegend } from "./locpanel.js";
import { PROFILE_SETS, basinsCsv, basinsOfSet, defaultSet, judgeBasins, leftText, profileFrom, type BasinUse, type ProfileSet } from "./profilesets.js"; // 2026-12-26
import { PROFILE_ABOUT, basinCount, classRowHtml, classRows, sharePc, type ClassRow, profileCompare, fmt, profileBarHtml, profileCsv, profileMonths, profileRows } from "./profile.js";
import { basinsInBounds, gridOver, joinBasins, speciesInBasins, viewSpeciesCsv } from "./viewspecies.js";
import { GbifRecord, RecordFilter, TYPES_NOTE, decades, facetCounts, facetParams, gbifSearchPage, recordRow, recordsParams, searchUrl, taxonParams, COL_XR_CHECKLIST } from "./gbifrecords.js";
import { HUC_NOTE, HUC_SOURCE, HucEntry, HucHit, basinsInUnit, hucCell, hucEntries, hucLineHtml, hucText, mayBeUS, nasLinks, searchUnits } from "./huc8.js";
import { COOCCUR_ABOUT, basinsOf, coRecorded, groupKeys, sameGenus, shareText } from "./cooccur.js";
import { DAMS_ABOUT, DAMS_CREDIT, DAM_COLOR, RISK_ABOUT, RISK_COLORS, RISK_RECORDED, RISK_SOURCE, damPopupHtml, damsOnTheWay, damsSummary, downstreamAtRisk, riskCsv, riskLayer, riskSummary } from "./risk.js";
import { ONSET_BASINS, MATCH_ABOUT, MATCH_WARNING, CLIMATE_PATH, DEFAULT_BASE, RECORDED_COLOR, SCORE_COLORS, SOURCE_COLOR, climateMatch, matchCsv, matchLayer, matchRows, matchSummary, parseClimate, regionCounts, regionOf, sourceBasins, REGION_DEFAULT_NOTE, defaultRegions, regionStats } from "./climatematch.js";
import { SPREAD_ABOUT, SPREAD_BANDS, SPREAD_UNDATED, SpreadBasin, spreadBasins, spreadByDecade, spreadColor, spreadExpression, spreadOutline, SPREAD_DOT_RADIUS, spreadRange, spreadStats } from "./spread.js";
import { ALERTS_ABOUT, alertRowHtml, alertsSummary, filterAlerts } from "./alertsview.js";
import { GRIIS_ABOUT, GRIIS_SOURCE, griisBadgeHtml, griisElsewhereBadgeHtml, griisElsewhereText, griisForCountries, griisPlaces, griisSameContinent, griisSummary, griisText } from "./griis.js";
import { statusOf, ESTABLISHMENT_ABOUT, ESTABLISHMENT_SOURCE, INTRODUCED_VALUES, introducedRecords, introducedSpecies, statusBadgeHtml, statusText } from "./establishment.js";
import {
  BASIS_OPTIONS,
  ESTABLISHMENT_OPTIONS,
  LICENCE_OPTIONS,
  UNCERTAINTY_OPTIONS,
  issueText,
  RecordFilters,
  decodeFilters,
  describeFilters,
  emptyFilters,
  encodeFilters,
  filtersActive,
  recordFilterClauses,
} from "./recordfilters.js";
import { BasinElsewhere, basinElsewhere, mapStats, overviewCsv, overviewRows, overviewTotals, pickerGroups, sortElsewhere, speciesInMaps, statsLine } from "./mappicker.js";
import { genusCommonName } from "./commonnames.js";
import { busiestGenus, demoButtonOff, demoIsStory, demoSteps, scriptStepMs, dotFitsStory, parseDemo, pickTourBasin, pickTourDot, pickTourGenus, taxonFitsPlace, withDemo } from "./demo.js";
import type { TourDot } from "./demo.js";
import { MAX_OVERLAYS, overlayColour, overlayCredit, overlayExampleOf, overlayExamplesHtml, overlayPopupHtml, overlaySwatch, parseOverlayIds, recordsInView } from "./overlays.js";
import { fillCoverage, reasonOf, unmapped } from "./coverage.js"; // 2026-12-31
import { AREAS_NOTE, CAREFUL_NOTE, SHADES, WITHHELD, WITHHELD_NOTE, otherFish, otherFishHtml, shadeOf, areaOf, areasHtml, gap, groupAreas, leftOutLine, meet, noPoint, riversOf, placesOf, strayCountries, strayHtml, townKey, townsOf, withoutPoint, type Area, type AreaGroup, type Care, type Lookups, type NoPoint, type Rivers } from "./unmapped.js"; // 2027-01-01
import { placeShapes, shapesById, viewOf as viewOfShapes, type Ring } from "./minimap.js";
import { usePlaces } from "./labelplaces.js";
import { basinsWithout, colorsWithout, entryWithout, guessedBinsClause, guessedClause, guessedNoteHtml, guessedNow, guessedPlaces, isGuessedPlace, propsWithout, rowsWithout, GUESSED_FROM } from "./guessedplaces.js"; // 2026-12-31
import { farBadgeHtml, farClause, farNoteHtml, farProvenanceHtml } from "./farrecords.js";
import { type ListBasin, checklistOpen, closeChecklist, initChecklist, openChecklist } from "./checklistpanel.js";
import { foldRenamed, mergeChecklists, mergedCounts, shortTitle, watchBadgeHtml, watchListKeys } from "./basinmerge.js";
import { fillFamilies } from "./genusfamilies.js";
import { nothingFound, offMap, rankHitsOf, reachesNamed, riverAtTown } from "./searchhelp.js";
import { MultiSpeciesLinkPlan, SpeciesLinkPlan, alsoInHtml, mapsForSpecies, notCoveredHtml, parseSpeciesKeys, planMultiSpeciesLink, planSpeciesLink, planTaxonLink, pointFromLink, nameOnlyLink, withResolvedName, genusOnlyLink, speciesLinkKey, hashSpeciesSearch, speciesElsewhere, speciesListLink, badSpeciesKeys, embedSpeciesSearch, linkedOn, SCOPE_TEXT } from "./specieslink.js";
import { CONNECTED_NOTE, NEAR_HOPS, NearHit, UpstreamHit, connectedCalloutHtml, connectedNotHere, downstreamDepth, nearText, upstreamCalloutHtml, upstreamNotHere, upstreamSummary } from "./upstream.js";
import { freeLabelSide, WELCOME_FISHES, WELCOME_TEXT, basinHeading, basinSize, basinSummary, dotMargin, hoverHint, mapsButtonText, recordCountries, roughPlace, welcomeLead } from "./firstvisit.js"; // 2026-12-22
import { nearNames, nameOfBasin, basinItems, basinPlaces, addHucNames, addSmallRivers, addWorldNames, nameBasinInfo, parseBasinNames, withBasinName, type BasinNames } from "./basinnames.js"; // 2026-12-24
import { publishedLists } from "./nativity.js";
import { namedAfterHtml, readNamedAfter } from "./namedafter.ts"; // 2026-12-31
import { asideHtml, authorHtml, labelHtml, nameHtml, peopleIndex, watchPeople } from "./people.ts";
import { drewHtml } from "./drawings.ts";
import { beginningsFile, reachedHtml } from "./reached.ts";
import { speciesId } from "./taxotree.ts";
import { fillAbout } from "./descriptions.ts";
import { familyOf, mountTree, readGenus } from "./treemap.ts";
import { genusNames, genusUrl, watchGenera, type GenusNames } from "./genuslinks.ts";
import { LIFE_SKIP, NATIVE_SHORT, labelName, NOT_FISH_GROUPS, groupsHere, notFishWords, threatSplit, threatText, unsure, liteOf, counts, counts as livesHere, lifeSummary, mergeLife, splitNameNote, STANDINGS, type LifeSpecies, type RiverLife } from "./riverlife.js"; // 2026-12-24
import { FishWater, addTraits, waterHtml, waterOf } from "./traits.js";
import { genusKinds, kindAndFamily } from "./fishkinds.js";
import { standingBadgeHtml, filterLife, groupChipsHtml, noneLeft, speciesRowHtml, standingChipsHtml, traitChoicesHtml, type LifeFilter } from "./lifeview.js";
import { basinFile, downloadsOf, farBasins, levelOfBasin, mapsWith } from "./riverdata.js";
import { ASKED_KEY, questionBox } from "./front.js"; // 2026-12-24
import { EXAMPLE_RIVERS, askHits, bindAsk, namedRivers, pageOfHit, wholeBasins } from "./riverask.js";
import { followedRivers } from "./follow.js";
import { addTileSources } from "./tilesource.js";
import { type CollectorHere, type Sampling, collectorsIn, samplingHtml, samplingOf, samplingShort } from "./sampling.js";
import { FEW_RECORDS, RiverGap, effortNote, fewRecordsNote, yearsTogether, effortText, onlyHere, onlyHereBadgeHtml, recordedNearby, recordsByBasin, riverGaps, riverRecordsText, samplingEffort } from "./effort.js";
import { EVERY_MAP_CREDIT, EXPORT_SIZES, ExportInfo, cropForAspect, describeExport, exportTitle, descriptionFileName, exportSizeById, qrWithQuietZone } from "./exportview.js";
import { metricFullName,
  BasinLevel,
  MetricDef,
  availableMetrics,
  basinLevels,
  browseCountries,
  checklistCsv,
  choroplethExpression,
  focusExpression,
  focusable,
  climateChartSvg,
  contextValues,
  countryName,
  envDivisor,
  exportFileName,
  filterChecklist,
  formatNumber,
  METRICS,
  ECOREGION_COLOURS,
  envValue,
  habitatIndicators,
  legendStops,
  levelAtZoom,
  levelLabel,
  levelZoomRanges,
  partZoomRanges,
  intersectZoom,
  neededZoomRanges, parentOutlineRanges,
  metricById,
  DEFAULT_METRIC,
  LEGACY_METRIC,
  metricDomain,
  metresPerPixel,
  pdfFromJpeg,
  scaleBar,
  shardEntry,
  sortChecklist,
  CONTINENT_NAMES,
} from "./report.js";

interface AppState {
  publicDataUrl: string;
  manifest: ReleaseManifest | null;
  basinsGeojson: GeoJsonFeature[];
  snapshotOccurrences: GeoJsonFeature[];
  approvedOccurrences: GeoJsonFeature[];
  deduplicatedCount: number;
  selectedMetric: string;
  selectedSpecies: string;
  minYear: number;
  maxYear: number;
  showBasins: boolean;
  showOccurrences: boolean;
  showApproved: boolean;
  mapInstance: any;
  usingMapLibre: boolean;
  mapLayerIds: {
    basinsFill: string[];
    basinsOutline: string[];
    occurrences: string[];
    bins: string[];
    letters: string[];
    speciesBins: string[];
    groupBins?: string[];
  };
  snapshotOwnIds: Set<string>;
  basemap: string;
  datasets: DatasetEntry[];
  dataset: DatasetEntry | null;
  speciesRows: SpeciesRow[];
  taxonEntries: TaxonEntry[];
  synonyms: Map<any, string[]>;
  selection: TaxonEntry | null;
  keyEntries: KeyEntry[];
  hiddenSpecies: Set<any>;
  useSpeciesKey: boolean;
  // Stage 11
  keyType: string;
  speciesGroup: string;
  trace: { kind: string; level: string; id: string; main: string; ids: string[]; depth: any; summary: string; color?: any; risk?: any; dams?: any; basis?: string };
  networks: Record<string, any>; // Stage 15: per level { net, loaded: Set of files }
  spread: { on: boolean; until: number; playing: any; doc: any; basins: SpreadBasin[]; level: string };
  griis: any; // Stage 14 part 2: GRIIS country checklists (griis.json), or null
  sensitive: any; // Stage 18: sensitive species of the release (sensitive.json), or null
  rowByKey: Map<string, any>;
  // Stage 10
  levels: BasinLevel[];
  levelMode: string;
  levelRanges: Record<string, number[]>;
  partZoom: Record<string, number[]>; // 2026-12-15: basin layer id -> the zooms its tile archive draws at
  levelLayers: Record<string, any>;
  baseExclude: Record<string, any>; // 2026-12-14: per level, the filter that leaves the map's basins out of the base
  metricDomains: Record<string, number[]>;
  countries: any;
  places: any; // 2026-12-12: countries.json plus states.json (states and provinces) as one list; null until loaded
  placeFilter: { codes: string[]; mode: string; bbox: number[] | null } | null; // 2026-12-12: one place's records on the map
  overlays: Map<string, any>; // 2026-12-12: other maps' records shown on this one, by dataset id
  overlaySel: string[]; // their ids, in the order ticked (sets their colours)
  countriesReady: Promise<void> | null;
  countryMulti: boolean; // 2026-12-12: "Select several countries" is on
  countrySel: string[]; // the countries ticked, in the order ticked
  otherCountries: Map<string, any>; // other maps' countries.json, by dataset id (null when it has none)
  report: any;
  pinned: BasinSnapshot | null;
  initialView: ViewState;
  recordFilters: RecordFilters;
  viewReady: boolean;
  gibsDateFromLink: boolean;
  // Stage 12b
  monthIndex: number;
  monthScale: string;
  monthBands: Record<string, Bands>;
  seasonThreshold: Record<string, number>;
  seasonMeasure: string;
  playTimer: any;
  // Stage 12c
  hillshade: boolean;
  elevationColours: boolean;
  terrain3d: boolean;
  exaggeration: number;
  opacity: Record<string, number>;
  gibsDate: string;
  gibsCompare: boolean;
  gibsCompareDate: string;
  comparePos: number;
  compareMap: any;
  lastPointLngLat: number[] | null;
}

const state: AppState = {
  publicDataUrl: "",
  manifest: null,
  basinsGeojson: [],
  snapshotOccurrences: [],
  approvedOccurrences: [],
  deduplicatedCount: 0,
  selectedMetric: DEFAULT_METRIC,
  selectedSpecies: "",
  minYear: 1900,
  maxYear: new Date().getFullYear(),
  showBasins: true,
  showOccurrences: true,
  showApproved: true,
  mapInstance: null,
  usingMapLibre: false,
  mapLayerIds: { basinsFill: [], basinsOutline: [], occurrences: [], bins: [], letters: [], speciesBins: [] },
  snapshotOwnIds: new Set<string>(),
  basemap: DEFAULT_BASEMAP,
  datasets: [],
  dataset: null,
  speciesRows: [],
  taxonEntries: [],
  synonyms: new Map<any, string[]>(),
  selection: null,
  keyEntries: [],
  hiddenSpecies: new Set<any>(),
  useSpeciesKey: false,
  keyType: "gbif_backbone",
  speciesGroup: "",
  trace: { kind: "", level: "", id: "", main: "", ids: [], depth: null, summary: "" },
  networks: {},
  spread: { on: false, until: 0, playing: null, doc: null, basins: [], level: "" },
  griis: null,
  sensitive: null,
  rowByKey: new Map<string, any>(),
  levels: [],
  levelMode: "auto",
  levelRanges: {},
  partZoom: {},
  levelLayers: {},
  baseExclude: {},
  metricDomains: {},
  countries: null,
  places: null,
  placeFilter: null,
  overlays: new Map(),
  overlaySel: [],
  countriesReady: null,
  countryMulti: false,
  countrySel: [],
  otherCountries: new Map(),
  report: null,
  pinned: null,
  initialView: {},
  recordFilters: emptyFilters(),
  viewReady: false,
  gibsDateFromLink: false,
  monthIndex: currentMonthIndex(),
  monthScale: "auto",
  monthBands: {},
  seasonThreshold: { ...SEASON_DEFAULTS },
  seasonMeasure: "longest",
  playTimer: null,
  hillshade: false,
  elevationColours: false,
  terrain3d: false,
  exaggeration: TERRAIN_EXAGGERATION.def,
  opacity: defaultOpacity(),
  gibsDate: addDays(isoDate(new Date()), -8),
  gibsCompare: false,
  gibsCompareDate: addDays(isoDate(new Date()), -190),
  comparePos: 50,
  compareMap: null,
  lastPointLngLat: null,
};

const OCCURRENCE_COLOR = "#0284c7";

/** Stage 12b: the selected monthly/season metric, or null for the Stage 10 metrics. */
function selectedMonthly(): any {
  return monthlyMetricById(state.selectedMetric);
}

/** Levels the current metric can be drawn on (monthly values exist on Levels 3 and 6 only). */
function metricLevels(): BasinLevel[] {
  if (state.spread.on) {
    const lv = state.levels.filter((l) => l.key === state.spread.level);
    return lv.length ? lv : state.levels;
  }
  if (!selectedMonthly()) return state.levels;
  const keys = monthlyLevels(state.manifest);
  const lv = state.levels.filter((l) => keys.includes(l.key));
  return lv.length ? lv : state.levels;
}

function metricLevelMode(): string {
  if (state.spread.on) return "auto";
  if (!selectedMonthly()) return state.levelMode;
  return metricLevels().some((l) => l.key === state.levelMode) ? state.levelMode : "auto";
}

function monthlyBands(mm: any): Bands {
  return state.monthBands[mm.id] || bandsFromValues(mm.prefix === "env_t" ? [-10, 30] : [0, 300], mm.ramp, mm.unit);
}

/** A MetricDef describing what is on screen (monthly metrics get their month, threshold and bands). */
function displayMetric(): MetricDef {
  const mm = selectedMonthly();
  if (!mm) return metricById(state.selectedMetric);
  if (mm.kind === "season") {
    const th = state.seasonThreshold[mm.season] ?? SEASON_DEFAULTS[mm.season];
    const measure = state.seasonMeasure === "total" ? "total months" : "longest run, Dec–Jan wraps";
    return { id: mm.id, envKey: "", label: `${mm.label}: months with ${mm.season === "dry" ? "≤" : "≥"}${th} mm (${measure})`, unit: "months",
      kind: "bands", ramp: [], group: "Climate by month", bands: seasonBands(mm), source: CLIMATE_SOURCE,
      about: "Counts long-term average months; it does not say when a particular pool fills or dries." };
  }
  return { id: mm.id, envKey: "", label: `${mm.label.replace(" by month", "")}, ${MONTH_NAMES[state.monthIndex]} (${mm.unit})${state.monthScale === "lock" ? " · locked scale" : state.monthScale === "month" ? " · scale for this month" : state.monthScale === "tropical" && mm.prefix === "env_t" ? ` · split at ${TROPICAL_SPLIT_C} °C` : ""}`,
    unit: mm.unit, kind: "bands", ramp: [], group: "Climate by month", bands: monthlyBands(mm), source: CLIMATE_SOURCE, about: CLIMATE_ABOUT };
}

/** 2026-12-13: dot rings are drawn thicker over coloured basins, so dots stay clear on warm or dark colours. */
function dotRing(): number {
  return metricById(state.selectedMetric).kind !== "none" || Boolean(selectedMonthly()) ? 1.8 : 1;
}

// 2026-12-13: legend titles a visitor can read at a glance (the menu keeps the shorter names)
const LEGEND_TITLES: Record<string, string> = {
  occurrence_count: "GBIF records per river basin",
  species_count: "Species recorded per river basin",
  threatened_count: "Records of threatened species per river basin",
  env_air_temp_c: "Air temperature, annual average (°C)",
  env_precip_mm: "Rainfall, annual (mm)",
};
const LEGEND_NOTES: Record<string, string> = {
  env_air_temp_c: "The climate of each river basin, not water temperature",
  env_precip_mm: "Average rainfall over each river basin",
};

function legendTitle(metric: MetricDef): string {
  return LEGEND_TITLES[metric.id] || `${metric.label}${metric.unit && metric.kind !== "count" ? ` (${metric.unit})` : ""}`;
}

/** Choropleth for one HydroBASINS level: colours stretch to the basins in view (Stage 10). */
let storyGround = false; // 2026-12-25: a story step on the satellite background: no colours of a spread over the picture

/** The open map and its release, as guessedplaces.ts asks for them. */
const thisRelease = (): [string, string] => [state.dataset ? String(state.dataset.id) : "default", String(state.manifest?.current_version || "")];

function levelFillExpression(levelKey: string): any {
  if (state.spread.on && storyGround) return "rgba(0,0,0,0)";
  if (state.spread.on) {
    return levelKey === state.spread.level ? spreadExpression(state.spread.basins, state.spread.until) : "rgba(0,0,0,0)";
  }
  const mm = selectedMonthly();
  if (mm) {
    if (!monthlyLevels(state.manifest).includes(levelKey)) return "#e5e7eb";
    if (mm.kind === "season") return seasonExpression(mm, state.seasonThreshold[mm.season] ?? SEASON_DEFAULTS[mm.season], state.seasonMeasure);
    return monthlyExpression(mm.prefix, state.monthIndex, monthlyBands(mm));
  }
  const metric = metricById(state.selectedMetric);
  if (overEveryMap(metric.id) && metric.bands) {
    if (metric.id === ALL_FISHES) void loadRichness();
    else void loadStudy();
    return richnessExpression(metric.id === ALL_FISHES ? richness : study && study[metric.id], levelKey, metric.bands);
  }
  const known = state.metricDomains[`${levelKey}:${metric.id}`];
  // 2026-12-18: a value colouring (air temperature and the like) waits, see-through, for the view's own range: on a
  // fallback 0-1 scale every basin showed the top colour (solid red) for a moment before the legend appeared
  if (!known && metric.kind === "value" && !metric.expression) return "rgba(0,0,0,0)";
  const domain = known || (metric.kind === "count" ? [0, 100] : [0, 1]);
  const divisor = metric.envKey ? envDivisor(state.manifest, metric.envKey) : 1;
  const base = colorsWithout(choroplethExpression(metric, domain, divisor), metric.id, ...thisRelease(), guessedNow());
  // 2026-12-20: a legend entry in focus keeps its basins' colour and fades the rest
  return legendFocus && legendFocus.metric === metric.id ? focusExpression(metric, legendFocus.value, base, divisor) : base;
}

// --- 2026-12-24: fish species over all maps (richness.ts), and the opening view: those colours without one map's dots ---

let richness: Richness | null = null;
let richnessLoad: Promise<void> | null = null;

function loadRichness(): Promise<void> {
  richnessLoad ??= fetchJsonWithTimeout("/basin-richness.json", 15000).then((doc: any) => {
    richness = parseRichness(doc);
    if (!richness) throw new Error("no richness data");
    updateChoropleth();
  }).catch(() => { leaveOpeningView(); }); // without the numbers: the open map's records, as before
  return richnessLoad;
}

let mapsKnown = false; // the list of maps has been asked for, and answered or not
let study: Record<string, Richness> | null = null;
let studyLoad: Promise<void> | null = null;

/** How well studied, and narrow ranges: read when one of them is chosen. */
function loadStudy(): Promise<void> {
  if (onOpeningView()) getEl("tour-offer")?.remove(); // it speaks of the other colours
  studyLoad ??= fetchJsonWithTimeout("/basin-study.json", 15000).then((doc: any) => {
    study = parseStudy(doc);
    if (!study) throw new Error("no study data");
    updateChoropleth();
  }).catch(() => { studyLoad = null; mapNote("These colors could not be loaded. Choose them again to retry.", 7000); });
  return studyLoad;
}

/** 2026-12-27: rainfall, outlines and the like were chosen over all fishes: they belong to no map, so the view stays that of
 *  all fishes, where it used to turn into the killifish map. */
let stillTogether = false;

/** All fishes together, and the dots of no single map: how the bare address opens. */
const onOpeningView = (): boolean => !state.showOccurrences && (overEveryMap(state.selectedMetric) || (stillTogether && !countsOneMap(state.selectedMetric)));

let fishesSaid: boolean | null = null;

/** 2026-12-27: `body.all-fishes` hides what speaks of the open map alone (.one-map in styles.css) and shows what stands in its
 *  place (.every-map). The open map under all fishes is the killifish one, which nobody chose there. */
function syncWhichFishes(): void {
  const all = onOpeningView();
  if (all === fishesSaid) return;
  fishesSaid = all;
  document.body.classList.toggle("all-fishes", all);
  fillContinents();
  renderCountryList();
  renderColourQuick();
}

/** Where a visitor chooses one group of fishes: the map picker, opened. */
function openMapPicker(): void {
  setTimeout(() => { // after this click has finished: the picker closes on a click outside it
    const go = getEl("btn-go-layers");
    if (go && go.getClientRects().length) go.click(); // phones: the panel slides up first
    else revealPanel("left");
    const btn = getEl("map-picker-btn");
    btn?.scrollIntoView({ block: "center" });
    if (getEl("map-picker")?.classList.contains("hidden")) btn?.click();
  }, 0);
}

function showRecordDots(on: boolean): void {
  state.showOccurrences = state.showApproved = on;
  for (const id of ["toggle-occurrences", "toggle-approved"]) { const box = getEl(id); if (box) box.checked = on; }
}

let provenanceOf = "";

/** 2026-12-26: "About the data" speaks of what is on the map: every map together on the opening view, where it used to give
 *  the version and download of the killifish map alone; else the open map. */
function syncProvenance(): void {
  const manifest: any = state.manifest;
  if (!manifest) return;
  const every = !embedMode && onOpeningView();
  const now = every ? "all" : String(manifest.current_version);
  if (now === provenanceOf) return;
  provenanceOf = now;
  const version = getEl("badge-version"), doi: any = getEl("badge-doi"), all = getEl("provenance-all"), one = getEl("provenance-text");
  if (version) version.textContent = every ? `All ${ATLAS.maps} maps together: ${ATLAS.species.toLocaleString("en-US")} species, ${roughly(ATLAS.records)} records` : `Release: ${manifest.current_version}`;
  if (doi) {
    doi.textContent = every ? "GBIF downloads of every map" : `GBIF DOI: ${manifest.provenance.gbif_doi}`;
    doi.href = every ? "/?report=maps" : `https://doi.org/${manifest.provenance.gbif_doi}`;
    if (every) doi.removeAttribute("target"); else doi.target = "_blank";
  }
  if (all) {
    all.hidden = !every;
    if (every && !all.innerHTML) all.innerHTML = `<p><strong>On the map now:</strong> every fish map together.</p>
      <p><strong>The whole site:</strong> ${escapeHtml(ATLAS.species.toLocaleString("en-US"))} species, each counted once, from ${escapeHtml(roughly(ATLAS.records))} GBIF records in ${escapeHtml(ATLAS.basins.toLocaleString("en-US"))} river basins, on ${ATLAS.maps} maps. Downloaded from GBIF between ${escapeHtml(dayInWords(ATLAS.oldest))} and ${escapeHtml(dayInWords(ATLAS.newest))}.</p>
      <p>Each map has its own GBIF download, with a DOI to cite: <a href="/?report=maps">the maps and their downloads</a>. Basins: HydroSHEDS. Climate and land: BasinATLAS. Names: Catalogue of Life.</p>${companionHtml()}`;
  }
  if (one) one.hidden = every;
  const why = getEl("data-empty");
  if (why && !why.innerHTML) why.innerHTML = emptyNoteHtml();
}

/** Back to every fish as colours, after the tour. */
function toOpeningView(): void {
  if (!richness || selectedRows().length) return;
  state.selectedMetric = ALL_FISHES;
  showRecordDots(false);
  const sel = getEl("select-metric");
  if (sel) sel.value = ALL_FISHES;
  syncMapFiltersAndLayers();
  updateChoropleth();
  renderClimateControls();
  scheduleUrlSync();
}

/** Whether anything is recorded in a basin, for the label under the mouse: over all fishes, species of every map (a catchment
 *  shows the basin it lies in, richness.ts); else the open map's records. */
function recordedIn(props: any, level: string): number {
  if (!onOpeningView()) return Number(props.occurrence_count) || 0;
  if (!richness) { void loadRichness(); return 1; }
  const code = Number(props.pfaf_id) || 0;
  return !code ? 1 : (level === "03" ? richness.wide[code] : richness.fine[level === "08" ? Math.floor(code / 100) : code]) || 0;
}

/** To one map's records: when a species, a group or a map is chosen, or by the button in the key. */
function leaveOpeningView(): void {
  if (!onOpeningView()) return;
  getEl("tour-offer")?.remove(); // it speaks of these colours
  if (overEveryMap(state.selectedMetric)) state.selectedMetric = DEFAULT_METRIC;
  stillTogether = false;
  showRecordDots(true);
  const sel = getEl("select-metric");
  if (sel) sel.value = state.selectedMetric;
  renderLivebearerSwitch();
  syncMapFiltersAndLayers();
  updateChoropleth();
  renderClimateControls();
  scheduleUrlSync();
}

/** 2026-12-20: the legend entry picked out on the map (a band's index, or an ecoregion's ID), or null. */
let legendFocus: { metric: string; value: number } | null = null;

function repaintBasinFills(): void {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return;
  for (const levelKey of Object.keys(state.levelLayers || {})) {
    for (const id of state.levelLayers[levelKey]?.fill || []) if (map.getLayer(id)) map.setPaintProperty(id, "fill-color", levelFillExpression(levelKey));
  }
}

function setLegendFocus(value: number | null): void {
  legendFocus = value === null || (legendFocus && legendFocus.metric === state.selectedMetric && legendFocus.value === value)
    ? null : { metric: state.selectedMetric, value };
  repaintBasinFills();
  renderChoroplethLegend();
  renderFilterChips(); // 2026-12-20
}

function focusedValue(): number | null {
  return legendFocus && legendFocus.metric === state.selectedMetric ? legendFocus.value : null;
}

// 2026-12-11: islands HydroBASINS leaves out are counted in stand-in basins drawn from the GSHHG coastline.
const STAND_IN_NOTE = "An island HydroBASINS does not map: this stand-in basin is its GSHHG coastline, so it has no river network or BasinATLAS values.";

function isStandIn(props: any): boolean {
  return Boolean(props && props.stand_in === "island");
}

function standInIdHtml(props: any, lvl: any): string {
  return `${lvl ? `${escapeHtml(levelLabel(lvl.level))} &middot; ` : ""}stand-in island basin <code>${escapeHtml(props.hybas_id)}</code>`;
}

function getEl(id: string): any {
  return document.getElementById(id);
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 2026-12-15: the compass (a red and dark needle with N, styles.css) only while the map is rotated or tilted: on a
 * north-up, flat map it had nothing to do and read as a dead "up" button. Pressing it straightens the map. */
function setupCompass(map: any): void {
  const btn: any = map.getContainer ? map.getContainer().querySelector(".maplibregl-ctrl-compass") : null;
  if (!btn) return;
  const update = () => {
    const bearing = Number(map.getBearing()) || 0;
    const pitch = Number(map.getPitch()) || 0;
    const off = Math.abs(bearing) < 0.5 && pitch < 0.5;
    btn.classList.toggle("bm-compass-off", off);
    const label = pitch >= 0.5 ? "Reset to north and flatten the map" : "Reset to north";
    btn.title = label;
    btn.setAttribute("aria-label", label);
  };
  for (const ev of ["rotate", "pitch", "moveend", "load"]) map.on(ev, update);
  update();
}

async function fetchJsonWithTimeout(url: string, timeoutMs: number): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} for ${url}`);
    }
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

async function probeApiStatus(): Promise<{ online: boolean; publicDataUrl: string }> {
  const apiBadge = getEl("badge-api");
  const offlineBanner = getEl("api-offline-banner");
  let resolvedDataUrl = "";

  try {
    const configAhead = fetchJsonWithTimeout("/api/config", 2500); // 2026-12-24: side by side, not one after the other
    configAhead.catch(() => undefined);
    const health: ApiHealthResponse = await fetchJsonWithTimeout("/api/health", 2500);
    if (health.status !== "ok") {
      throw new Error(`Unexpected health status: ${health.status}`);
    }
    const config: ApiConfigResponse = await configAhead;
    resolvedDataUrl = config.public_data_url || health.public_data_url || "";

    document.body.classList.toggle("env-production", health.environment === "production"); // 2026-12-15
    if (apiBadge) {
      apiBadge.textContent = `Submissions and search service: online${health.environment === "production" ? "" : ` (${health.environment})`}`;
      apiBadge.className = "data-line";
    }
    if (offlineBanner) {
      offlineBanner.classList.add("hidden");
    }
    return { online: true, publicDataUrl: resolvedDataUrl };
  } catch (_err) {
    if (apiBadge) {
      apiBadge.textContent = "Submissions service: offline (the map still works)";
      apiBadge.className = "data-line warn";
    }
    if (offlineBanner) {
      offlineBanner.classList.remove("hidden");
    }
    return { online: false, publicDataUrl: "" };
  }
}

async function verifyRangeProbe(url: string): Promise<{ status: number; tiles: number; maxZoom: number }> {
  const resp = await fetch(url, {
    method: "GET",
    headers: { Range: "bytes=0-126" },
  });
  if (resp.status !== 206 && resp.status !== 200) {
    throw new Error(`Range probe failed with HTTP ${resp.status}`);
  }
  const buf = await resp.arrayBuffer();
  const header = parsePmtilesHeaderBytes(buf.slice(0, 127));
  return {
    status: resp.status,
    tiles: header.numAddressedTiles,
    maxZoom: header.maxZoom,
  };
}

async function showRangeBadge(manifest: ReleaseManifest): Promise<void> {
  const rangeBadge = getEl("badge-range");
  try {
    const [basinsProbe, occProbe] = await Promise.all([manifest.layers.basins.path, manifest.layers.occurrences.path]
      .map((path) => verifyRangeProbe(resolveDataUrl(state.publicDataUrl, path))));
    if (rangeBadge) {
      rangeBadge.textContent = `Map files: ${basinsProbe.tiles.toLocaleString("en-US")} basin tiles, ${occProbe.tiles.toLocaleString("en-US")} record tiles (HTTP ${basinsProbe.status})`;
      rangeBadge.className = "data-line";
    }
  } catch (err: any) {
    if (rangeBadge) {
      rangeBadge.textContent = `Map files could not be checked: ${err?.message || "failed"}`;
      rangeBadge.className = "data-line warn";
    }
  }
}

/** 2026-12-22: the details panel's first card is what was just opened: the record or the basin, the other below it. */
function detailsFirst(what: "record" | "basin"): void {
  document.querySelector(".inspector")?.classList.remove("species-asked");
  const panel = document.querySelector(".inspector") as HTMLElement | null;
  if (!panel) return;
  panel.classList.toggle("record-first", what === "record");
  panel.classList.toggle("basin-first", embedMode && what === "basin"); // 2026-12-24: an embed's sheet began with the species card
  if (what === "record") panel.scrollTo({ top: 0 });
}

function renderBasinScalars(props: BasinScalarProperties, levelKey: string): void {
  const container = getEl("basin-scalars");
  if (!container) return;
  if (!embedMode) revealPanel("right");
  detailsFirst("basin");
  if (embedMode) postToHost(basinMessage(props, levelKey));
  // 2026-12-15: with a species or group card open above it, the basin's details start below the fold: bring them
  // into view, or a click on the map seems to do nothing
  // (2026-12-22: in embeds too)
  if (!getEl("species-key-card")?.classList.contains("hidden")) {
    setTimeout(() => { const card = getEl("basin-inspector"); if (card) scrollWithin(card); }, 80);
  }
  const lvl = state.levels.find((l) => l.key === levelKey);
  const p: any = props;
  const temp = p.env_air_temp_c;
  const precip = p.env_precip_mm;
  const climate = temp !== undefined && temp !== null && temp !== ""
    ? `<div class="metric-tile"><div class="metric-label">Climate (annual)</div><div class="metric-value">${escapeHtml(formatNumber(Number(temp)))} °C${precip !== undefined && precip !== null && precip !== "" ? ` · ${escapeHtml(formatNumber(Number(precip)))} mm` : ""}</div></div>`
    : "";
  // 2026-12-22: the codes researchers cite, at the end of the card instead of under its name
  const idsEl = getEl("basin-ids");
  if (idsEl) {
    idsEl.innerHTML = isStandIn(props) ? standInIdHtml(props, lvl)
      : `For reference: HydroBASINS ${lvl ? `level ${escapeHtml(lvl.level)}, ` : ""}HYBAS_ID <code>${escapeHtml(props.hybas_id)}</code>, Pfafstetter <code>${escapeHtml(props.pfaf_id)}</code>${p.basin_name_source === "huc" ? ". Name: from USGS HUC-8 watersheds" : p.basin_name_source === "place" ? ". No river name was found for this basin, so it is described by the nearest town (GeoNames, CC BY 4.0)" : p.basin_name_source === "matched" ? ". River name matched automatically from GeoNames (CC BY 4.0), Wikidata and Natural Earth, not checked by hand" : p.basin_name_source ? ". River names: GeoNames (CC BY 4.0), Wikidata and Natural Earth" : ""}`;
  }
  container.innerHTML = `
    <div style="margin-bottom: 0.6rem;">
      <strong id="basin-heading" style="font-size: 1rem;">${escapeHtml(basinHeading(props.basin_name))}</strong>
      ${p.basin_context ? `<div id="basin-context" class="basin-context">${escapeHtml(p.basin_context)}</div>` : ""}
      ${p.basin_former && !embedMode ? `<div class="basin-context">${escapeHtml(p.basin_former)}</div>` : ""}
      <div class="muted-note">${escapeHtml(isStandIn(props) ? "Small island" : basinSize(lvl?.level))}</div>
      ${embedMode && !onOpeningView() ? "" : `<div id="life-card" class="life-card"></div>`}
      <div class="one-map">
      ${embedMode ? "" : `<h3 class="this-map-head">On this map: ${escapeHtml(state.dataset ? state.dataset.title : "its species")}</h3>`}
      <p class="basin-summary">${escapeHtml(basinSummary({ records: props.occurrence_count, species: props.species_count, threatened: props.threatened_count,
    introduced: p.introduced_species, minYear: props.min_year, maxYear: props.max_year }))}</p>
      <p id="card-without" class="basin-summary"></p>
      </div>
      ${ecoregionLineHtml((props as any).env_ecoregion)}
      <div id="huc8-card" class="muted-note huc8-box"></div>
      <div id="springs-card" class="muted-note huc8-box"></div>
      ${isStandIn(props) ? `<p class="muted-note stand-in-note">${escapeHtml(STAND_IN_NOTE)}</p>` : ""}
    </div>
    <div class="metric-grid">
      <div class="metric-tile one-map">
        <div class="metric-label">Records</div>
        <div class="metric-value">${escapeHtml(Number(props.occurrence_count || 0).toLocaleString("en-US"))}</div>
      </div>
      <div class="metric-tile one-map">
        <div class="metric-label">Species</div>
        <div class="metric-value">${escapeHtml(Number(props.species_count || 0).toLocaleString("en-US"))}</div>
      </div>
      <div class="metric-tile one-map">
        <div class="metric-label">Threatened-species records</div>
        <div class="metric-value">${escapeHtml(Number(props.threatened_count || 0).toLocaleString("en-US"))}</div>
      </div>
      ${p.introduced_species !== undefined ? `<div class="metric-tile one-map" title="${escapeHtml(ESTABLISHMENT_ABOUT)}">
        <div class="metric-label">Stated as introduced</div>
        <div class="metric-value">${escapeHtml(Number(p.introduced_species || 0))} sp. · ${escapeHtml(Number(p.introduced_count || 0).toLocaleString("en-US"))} rec.</div>
      </div>` : ""}
      <div class="metric-tile one-map">
        <div class="metric-label">Year span</div>
        <div class="metric-value">${props.min_year ? `${escapeHtml(props.min_year)}&ndash;${escapeHtml(props.max_year)}` : "undated"}</div>
      </div>
      <div class="metric-tile every-map">
        <div class="metric-label">Records, all fishes</div>
        <div class="metric-value" id="every-records">…</div>
      </div>
      <div class="metric-tile every-map">
        <div class="metric-label">Years</div>
        <div class="metric-value" id="every-years">…</div>
      </div>
      <div class="metric-tile">
        <div class="metric-label">Area</div>
        <div class="metric-value">${escapeHtml(Number(props.sub_area_km2 || 0).toLocaleString("en-US"))} km&sup2;</div>
      </div>
      ${climate}
    </div>
  `;
}

/** 2026-12-12: "only recorded in this basin" for a species row, at the release's primary level only. */
function onlyHereBadge(sp: any, levelKey: string): string {
  const primary = state.levels.find((l) => l.primary)?.key ?? "06";
  const row = state.rowByKey.get(String(sp.taxonKey));
  return onlyHereBadgeHtml(onlyHere(row, sp.count, levelKey, primary, `level ${Number(levelKey)}`), escapeHtml);
}

/** How many species of a basin list are only recorded there, and the level it is judged at. */
function onlyHereSummary(species: any[], levelKey: string): string {
  const primary = state.levels.find((l) => l.primary)?.key ?? "06";
  if (!state.rowByKey.size) return "";
  if (levelKey !== primary) {
    return `<p class="muted-note">"Only recorded in this basin" is judged at level ${escapeHtml(Number(primary))}; open a level ${escapeHtml(Number(primary))} basin to see it.</p>`;
  }
  const n = species.filter((sp: any) => onlyHere(state.rowByKey.get(String(sp.taxonKey)), sp.count, levelKey, primary, "")).length;
  return n ? `<p class="muted-note"><span class="only-here-badge">only basin</span> ${escapeHtml(n)} species ${n === 1 ? "is" : "are"} only recorded in this basin (level ${escapeHtml(Number(primary))}) in this map's GBIF data. Check the record counts: one or two records usually mean little sampling, not a narrow range.</p>` : "";
}

let upstreamHits: UpstreamHit[] = [];

/** 2026-12-12: on watch-list maps, species recorded upstream of this basin but not in it (network + species_basins). */
async function fillUpstream(id: string, level: string, main = ""): Promise<void> {
  const el = getEl("upstream-callout");
  if (!el) return;
  el.innerHTML = "";
  upstreamHits = [];
  if (!state.dataset || state.dataset.theme !== "Invasive species") { void fillConnected(id, level, main); return; }
  const sb: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  if (!sb || !networkEntry(String(sb.level).padStart(2, "0"))) return;
  const sbLevel = String(sb.level).padStart(2, "0");
  if (level !== sbLevel) {
    el.innerHTML = `<p class="muted-note">Watch-list species upstream: open a ${escapeHtml(levelLabel(Number(sbLevel)).toLowerCase())} basin to see them.</p>`;
    return;
  }
  el.innerHTML = `<p class="muted-note">Checking upstream basins…</p>`;
  try {
    const [doc, net] = await Promise.all([ensureSpeciesBasins(), loadNetwork(sbLevel, main)]);
    if (getEl("upstream-callout") !== el) return; // another basin was opened meanwhile
    if (!doc || !net || !net.byId.has(id)) { el.innerHTML = ""; return; }
    const dist = (x: string) => { const b = net.byId.get(x); return b ? Number(b.distMain) : null; };
    upstreamHits = upstreamNotHere(traceUp(net, id), doc.species, id, dist);
    const nameOf = (k: string) => (state.rowByKey.get(String(k)) || {}).name || k;
    el.innerHTML = `<h3 style="margin-top:0.75rem;">Upstream</h3>${upstreamCalloutHtml(upstreamHits, nameOf, escapeHtml)}`;
    el.querySelectorAll("[data-upsp]").forEach((b: any) => b.addEventListener("click", () => {
      const hit = upstreamHits.find((h) => h.key === String(b.dataset.upsp));
      if (!hit) return;
      state.trace = { kind: "upsp", level: sbLevel, id, main: "", ids: [id, ...hit.ids], depth: null,
        summary: upstreamSummary(hit, nameOf(hit.key)),
        color: ["match", ["to-string", ["get", "hybas_id"]], id, "#111827", "#e6550d"] } as any;
      applyTraceLayers();
      const status = getEl("trace-status");
      if (status) status.innerHTML = traceStatusHtml();
      wireTraceStatus();
      zoomToTrace();
    }));
  } catch (_err) {
    el.innerHTML = "";
  }
}

// --- 2026-12-13: few-record basins next to recorded ones on the same river (map outline and list) -------------

let gapCache: { key: string; level: string; gaps: Map<string, RiverGap> } | null = null;
let gapLoading: Promise<any> | null = null;

/** The map's gaps at its species_basins level, computed once per release (river network + species_basins). */
async function ensureGaps(): Promise<{ level: string; gaps: Map<string, RiverGap> } | null> {
  const sb: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  if (!sb) return null;
  const level = String(sb.level).padStart(2, "0");
  const entry = networkEntry(level);
  if (!entry || !entry.path) return null; // the whole network must be one file
  const key = `${state.dataset ? state.dataset.id : "default"}:${state.manifest?.current_version}:${level}`;
  if (gapCache && gapCache.key === key) return gapCache;
  if (!gapLoading) {
    gapLoading = (async () => {
      const [doc, net] = await Promise.all([ensureSpeciesBasins(), loadNetwork(level, "")]);
      if (!doc || !net) return null;
      if (!doc.__byBasin) doc.__byBasin = recordsByBasin(doc.species);
      gapCache = { key, level, gaps: riverGaps(net, doc.__byBasin, NEAR_HOPS, FEW_RECORDS) };
      return gapCache;
    })().finally(() => { gapLoading = null; });
  }
  return gapLoading;
}

function gapLegendHtml(plainItem = ""): string {
  const n = gapCache ? gapCache.gaps.size : 0;
  return `<li${plainItem}><span class="legend-swatch gap-swatch"></span>Dashed: ${FEW_RECORDS} or fewer records here, records within ${NEAR_HOPS} basins up- or downstream${n ? ` (${n.toLocaleString("en-US")})` : ""}
    <button type="button" class="link-btn" id="gap-list">List those in view</button></li>`;
}

let gapLayerKey = "";

function clearGapLayer(): void {
  const map = state.mapInstance;
  gapLayerKey = "";
  if (!map) return;
  for (let i = 0; i < 8; i++) if (map.getLayer(`gap-line-${i}`)) map.removeLayer(`gap-line-${i}`);
}

/** Dashed outlines on the gap basins while "Few GBIF records" is the colouring. */
async function syncGapLayer(): Promise<void> {
  const map = state.mapInstance;
  if (!map || state.selectedMetric !== "sparse_records") { clearGapLayer(); return; }
  let g: any = null;
  try { [g] = await Promise.all([ensureGaps(), loadWorldNames()]); } catch (_err) { g = null; }
  if (!g || state.selectedMetric !== "sparse_records") return;
  const entry = state.levelLayers[g.level];
  if (!entry) return;
  if (gapLayerKey === g.key && map.getLayer("gap-line-0")) return; // already drawn for this release
  gapLayerKey = g.key;
  const ids = [...g.gaps.keys()];
  entry.fill.forEach((fillId: string, i: number) => {
    const layer = map.getLayer(fillId);
    if (!layer) return;
    const id = `gap-line-${i}`;
    const filter = ["in", ["to-string", ["get", "hybas_id"]], ["literal", ids]];
    if (map.getLayer(id)) { map.setFilter(id, filter); return; }
    const before = styleLayers(map).find((l: any) => l.type === "circle" || l.type === "symbol")?.id;
    map.addLayer({ id, type: "line", source: layer.source, "source-layer": layer.sourceLayer, filter, ...partZoomProps(fillId),
      paint: { "line-color": "#c2410c", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.6, 8, 3.4], "line-dasharray": [2, 1.2], "line-opacity": 0.95 } }, before);
  });
  const li = getEl("gap-list")?.parentElement;
  if (li && !/\(\d/.test(li.textContent || "")) renderChoroplethLegend(); // show the count once known
}

/** The gap basins whose centre is in view, most nearby records first, in the report drawer. */
async function openGapList(): Promise<void> {
  const map = state.mapInstance;
  const r: any = { kind: "gaps", status: "loading", rows: [] };
  state.report = r;
  openReportDrawer();
  let g: any = null;
  try { g = await ensureGaps(); } catch (_err) { g = null; }
  if (state.report !== r) return;
  if (!g || !map) { r.status = "unavailable"; renderReport(); return; }
  const net = state.networks[g.level] ? state.networks[g.level].net : null;
  const bb = map.getBounds();
  const pts = function* () { for (const [id] of g.gaps) { const b = net && net.byId.get(id); if (b) yield [id, Number(b.lon), Number(b.lat)] as [string, number, number]; } };
  const inView = basinsInBounds(pts(), { west: bb.getWest(), south: bb.getSouth(), east: bb.getEast(), north: bb.getNorth() });
  const info: any = state.spread && state.spread.doc ? state.spread.doc.basin_info || {} : {};
  await Promise.race([Promise.all([loadWorldNames(), loadHucNames(g.level).catch(() => undefined)]), new Promise((done) => setTimeout(done, 15000))]);
  if (state.report !== r) return;
  nameBasinInfo(basinNames, info);
  const nameFor = (id: string) => String((withBasinName(basinNames, { hybas_id: id, basin_name: info[id] ? info[id][0] : `Basin ${id}` }) as any).basin_name || "");
  r.rows = [...inView].map((id) => ({ id, ...g.gaps.get(id), name: nameFor(id), country: info[id] && info[id][1] !== "unknown" ? info[id][1] : "" }))
    .sort((a: any, b: any) => b.records - a.records || a.here - b.here);
  r.level = g.level;
  r.total = g.gaps.size;
  r.status = "ok";
  renderReport();
}

function renderGapList(body: any, title: any, r: any): void {
  if (title) title.textContent = `${shortTitle(state.dataset?.title || "This map")}: few records here, records nearby on the river`;
  getEl("report-full")?.classList.add("hidden");
  if (r.status === "loading") { body.innerHTML = `<p class="muted-note">Reading the river network…</p>`; return; }
  if (r.status !== "ok") { body.innerHTML = `<p class="muted-note">This map has no river network for this list.</p>`; return; }
  const rows = r.rows.slice(0, 300);
  body.innerHTML = `<p class="muted-note">${escapeHtml(r.rows.length.toLocaleString("en-US"))} basin${r.rows.length === 1 ? "" : "s"} in view (of ${escapeHtml(r.total.toLocaleString("en-US"))} on this map) with ${FEW_RECORDS} or fewer of this map's records,
      but records within ${NEAR_HOPS} basins up- or downstream. <strong>Only records of ${escapeHtml(groupInWords())} count here</strong>; for another group, choose its map under “Map”. Few records may mean little sampling or few published records, not absence: candidates for a look, not predictions.</p>${emptyNoteHtml()}
    <div class="btn-row"><button id="gap-refresh" class="btn btn-small btn-primary" type="button">Update for this view</button>
      <button id="gap-csv" class="btn btn-small btn-ghost" type="button"${r.rows.length ? "" : " disabled"}>Download CSV</button></div>
    ${rows.length ? `<div class="table-scroll"><table class="species-table"><thead><tr><th>Basin</th><th class="num">Records here</th><th class="num">Basins nearby with records</th><th class="num">Their records</th></tr></thead>
      <tbody>${rows.map((x: any) => `<tr><td><button type="button" class="link-btn" data-gap="${escapeHtml(x.id)}">${escapeHtml(x.name || `Basin ${x.id}`)}</button>${x.country ? `<div class="muted-note">${escapeHtml(countryName(x.country, navigator.language || "en"))}</div>` : ""}</td>
        <td class="num">${escapeHtml(x.here)}</td><td class="num">${escapeHtml(x.basins)}</td><td class="num">${escapeHtml(Number(x.records).toLocaleString("en-US"))}</td></tr>`).join("")}</tbody></table></div>
      ${r.rows.length > rows.length ? `<p class="muted-note">First ${rows.length} shown; the CSV lists all.</p>` : ""}`
      : `<p class="muted-note">None in view. Zoom out or pan along a river with records.</p>`}`;
  getEl("gap-refresh")?.addEventListener("click", () => void openGapList());
  body.querySelectorAll("[data-gap]").forEach((b: any) => b.addEventListener("click", async () => {
    const hid = String(b.getAttribute("data-gap"));
    const x = r.rows.find((y: any) => y.id === hid);
    await openBasinById(hid, r.level, x && x.name ? String(x.name) : undefined);
    if (state.report && state.report.kind === "basin") openReportDrawer();
  }));
  getEl("gap-csv")?.addEventListener("click", () => {
    const q = (v: any) => { const t = String(v ?? ""); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const lines = ["hybas_id,basin_name,country,level,records_here,basins_nearby_with_records,records_nearby",
      ...r.rows.map((x: any) => [x.id, q(x.name), x.country, Number(r.level), x.here, x.basins, x.records].join(","))];
    const head = `# Basins with ${FEW_RECORDS} or fewer records and records within ${NEAR_HOPS} basins up- or downstream; basinmap.org ${state.dataset ? state.dataset.title : ""} release ${state.manifest?.current_version || ""}; GBIF.org doi:${state.manifest?.provenance?.gbif_doi || ""}`;
    downloadBlob(new Blob([`${head}\n${lines.join("\n")}\n`], { type: "text/csv;charset=utf-8" }), exportFileName("few records near the river", "csv", new Date()));
  });
}

// --- 2026-12-13: "Records on GBIF" on a species page (live GBIF: types, collectors, decades, records) ---------

interface GbifView { base: [string, string][]; total: number; types: GbifRecord[]; typeStatuses: string[]; collectors: { name: string; count: number }[];
  decades: { label: string; count: number }[]; filter: RecordFilter; page: number; rows: GbifRecord[]; count: number; retrieved: string; error: string }

async function loadGbifRecords(row: any, r: any): Promise<void> {
  const base = taxonParams(row.key, state.keyType);
  const g: GbifView = { base, total: 0, types: [], typeStatuses: [], collectors: [], decades: [], filter: { kind: "all", collector: "", types: [] },
    page: 0, rows: [], count: 0, retrieved: isoDate(new Date()), error: "" };
  r.gbif = g;
  try {
    const [years, coll, ts] = await Promise.all([
      gbifJson(searchUrl(facetParams(base, "year", 400))),
      gbifJson(searchUrl(facetParams(base, "recordedBy", 24))),
      gbifJson(searchUrl(facetParams(base, "typeStatus", 20))),
    ]);
    g.total = Number(years && years.count) || 0;
    g.decades = decades(facetCounts(years, "year"), g.total);
    g.collectors = facetCounts(coll, "recordedBy");
    g.typeStatuses = facetCounts(ts, "typeStatus").map((x) => x.name).filter((x) => x && x !== "NOTATYPE");
    g.filter.types = g.typeStatuses;
    if (g.typeStatuses.length) {
      const tj = await gbifJson(searchUrl([...base, ...g.typeStatuses.map((t) => ["typeStatus", t] as [string, string]), ["limit", "30"]]));
      g.types = (tj && Array.isArray(tj.results) ? tj.results : []).map(recordRow);
    }
    await loadGbifPage(g);
  } catch (err: any) {
    g.error = String(err?.message || err);
  }
  if (state.report === r) renderGbifRecords(row, r);
}

async function loadGbifPage(g: GbifView): Promise<void> {
  const j = await gbifJson(searchUrl(recordsParams(g.base, g.filter, g.page)));
  g.rows = (j && Array.isArray(j.results) ? j.results : []).map(recordRow);
  g.count = Number(j && j.count) || 0;
}

function gbifRecordLinks(x: GbifRecord): string {
  // 2027-01-01: without usable coordinates, the area its words bear out (unmapped.ts)
  const area = x.place && !x.place.skip && (x.place.code || x.place.words) ? ` <button type="button" class="link-btn" data-gbif-area="${escapeHtml(x.key)}" title="No coordinates: shade the river basin, state or country its label names">Show area on map</button>` : "";
  if (area) return `<a href="https://www.gbif.org/occurrence/${escapeHtml(x.key)}" target="_blank" rel="noopener noreferrer">GBIF record ↗</a> <span class="muted">no usable coordinates</span>${area}<span class="muted" data-gbif-area-said="${escapeHtml(x.key)}" role="status"></span>`;
  return `<a href="https://www.gbif.org/occurrence/${escapeHtml(x.key)}" target="_blank" rel="noopener noreferrer">GBIF record ↗</a>${x.lat !== null && x.lon !== null
    ? ` <button type="button" class="link-btn" data-gbif-map="${escapeHtml(x.lon)},${escapeHtml(x.lat)}">Show on map</button>` : ` <span class="muted">no coordinates</span>`}`;
}

function renderGbifRecords(row: any, r: any): void {
  const box = getEl("sr-gbif-body");
  const g: GbifView = r.gbif;
  if (!box || !g) return;
  if (g.error) { box.innerHTML = `<p class="muted-note">GBIF could not be reached (${escapeHtml(g.error)}). <a href="${escapeHtml(gbifSearchPage(row.key, state.keyType))}" target="_blank" rel="noopener noreferrer">Open the records on GBIF ↗</a></p>`; return; }
  const num = (n: number) => n.toLocaleString("en-US");
  // 2026-12-31: collector and identifier apart, each with a way to the person's page if the museum's spelling is known (people.ts)
  const who = (x: GbifRecord) => labelHtml(x.collector, escapeHtml, { museum: x.institution, country: x.code, year: x.year });
  const by = (x: GbifRecord) => (x.identifier ? `<div class="muted-note">Identified by ${labelHtml(x.identifier, escapeHtml, { museum: x.institution, year: x.identified })}</div>` : "");
  const typeCard = (x: GbifRecord) => `<div class="gbif-type"><span class="type-badge">${escapeHtml(x.types.join(", ") || "Type")}</span>
      <div class="muted-note">${nameHtml(x.name, escapeHtml)}</div>
      <div>${escapeHtml(x.specimen || x.institution || "Institution not reported")}</div>
      <div class="muted-note">${escapeHtml(x.date || "Undated")} · ${escapeHtml(x.locality || "Locality not reported")}</div>
      ${x.collector ? `<div class="muted-note">Collected by ${who(x)}</div>` : ""}${by(x)}
      <div class="muted-note">${gbifRecordLinks(x)}${x.licence ? ` · ${escapeHtml(x.licence)}` : ""}</div></div>`;
  const maxDec = Math.max(1, ...g.decades.map((d) => d.count));
  const f = g.filter;
  const pages = Math.max(1, Math.ceil(g.count / 20));
  box.innerHTML = `
    <p class="muted-note">Live from GBIF.org, retrieved ${escapeHtml(g.retrieved)}: ${escapeHtml(num(g.total))} record${g.total === 1 ? "" : "s"}, with or without coordinates.
      These can differ from this map's release ${escapeHtml(state.manifest?.current_version || "")}, which is fixed at its GBIF download. Dates use GBIF's reading of each record.
      <a href="${escapeHtml(gbifSearchPage(row.key, state.keyType))}" target="_blank" rel="noopener noreferrer">All records on GBIF ↗</a></p>
    <h4>Type specimens</h4>
    ${g.types.length ? `<div class="gbif-types">${g.types.slice(0, 6).map(typeCard).join("")}</div>
      ${g.types.length > 6 ? `<details><summary>${g.types.length - 6} more type records</summary><div class="gbif-types">${g.types.slice(6).map(typeCard).join("")}</div></details>` : ""}
      <p class="muted-note">${escapeHtml(TYPES_NOTE)}</p>`
      : `<p class="muted-note">No records on GBIF report a type status for this species.</p>`}
    <h4>Collectors</h4>
    ${g.collectors.length ? `<ul class="gbif-collectors">${g.collectors.map((c) => `<li><button type="button" class="link-btn" data-gbif-coll="${escapeHtml(c.name)}">${escapeHtml(c.name)}</button> <span class="muted">${escapeHtml(num(c.count))}</span>${asideHtml(c.name, escapeHtml)}</li>`).join("")}</ul>
      <p class="muted-note">As each publisher wrote the name, so one person or team can appear in several spellings. Choose one to list its records below.</p>`
      : `<p class="muted-note">No collector names on these records.</p>`}
    <h4>Records by decade</h4>
    ${g.decades.length ? `<div class="gbif-decades">${g.decades.map((d) => `<div class="gbif-dec"><span class="gbif-dec-l">${escapeHtml(d.label)}</span>
      <span class="gbif-dec-bar"><span style="width:${Math.max(2, Math.round((d.count / maxDec) * 100))}%"></span></span><span class="muted">${escapeHtml(num(d.count))}</span></div>`).join("")}</div>
      <p class="muted-note">When records were made, not whether the species is still there.</p>` : `<p class="muted-note">No records.</p>`}
    <h4 id="gbif-table-head">Records</h4>
    <div class="checklist-controls">
      <select id="gbif-kind" aria-label="Which records">
        <option value="all"${f.kind === "all" ? " selected" : ""}>All records</option>
        <option value="specimens"${f.kind === "specimens" ? " selected" : ""}>Preserved specimens</option>
        ${g.typeStatuses.length ? `<option value="types"${f.kind === "types" ? " selected" : ""}>Type specimens</option>` : ""}
      </select>
      ${f.collector ? `<span class="chip">Collector: ${escapeHtml(f.collector)} <button type="button" class="link-btn" id="gbif-coll-clear" aria-label="Show all collectors">×</button></span>` : ""}
      <span class="muted-note">${escapeHtml(num(g.count))} record${g.count === 1 ? "" : "s"} · page ${g.page + 1} of ${pages}</span>
      <button type="button" class="btn btn-small btn-ghost" id="gbif-prev"${g.page > 0 ? "" : " disabled"}>Previous</button>
      <button type="button" class="btn btn-small btn-ghost" id="gbif-next"${g.page + 1 < pages ? "" : " disabled"}>Next</button>
    </div>
    <div class="table-scroll"><table class="species-table gbif-table"><thead><tr><th>Date</th><th>Collector</th><th>Locality</th><th>Specimen</th><th>Record</th></tr></thead>
      <tbody>${g.rows.map((x) => `<tr><td>${escapeHtml(x.date || "Undated")}${x.types.length ? `<div><span class="type-badge">${escapeHtml(x.types.join(", "))}</span></div>` : ""}</td>
        <td>${who(x) || "Not reported"}${by(x)}</td><td>${escapeHtml(x.locality || "Not reported")}</td>
        <td>${escapeHtml(x.specimen || "–")}<div class="muted-note">${escapeHtml(x.basis)}</div></td>
        <td class="muted-note">${gbifRecordLinks(x)}<div>${escapeHtml(x.licence || "license not stated")}${x.issues ? ` · ${escapeHtml(x.issues)} GBIF data check${x.issues === 1 ? "" : "s"}` : ""}</div></td></tr>`).join("")}</tbody></table></div>`;
  const reload = async () => {
    const tb = box.querySelector(".gbif-table tbody");
    if (tb) tb.innerHTML = `<tr><td colspan="5" class="muted-note">Loading…</td></tr>`;
    try { await loadGbifPage(g); } catch (err: any) { g.rows = []; g.count = 0; }
    if (state.report === r) { renderGbifRecords(row, r); getEl("gbif-table-head")?.scrollIntoView({ block: "nearest" }); }
  };
  getEl("gbif-kind")?.addEventListener("change", (e: any) => { g.filter.kind = e.target.value; g.page = 0; void reload(); });
  getEl("gbif-coll-clear")?.addEventListener("click", () => { g.filter.collector = ""; g.page = 0; void reload(); });
  getEl("gbif-prev")?.addEventListener("click", () => { g.page = Math.max(0, g.page - 1); void reload(); });
  getEl("gbif-next")?.addEventListener("click", () => { g.page += 1; void reload(); });
  box.querySelectorAll("[data-gbif-coll]").forEach((b: any) => b.addEventListener("click", () => { g.filter.collector = String(b.getAttribute("data-gbif-coll")); g.page = 0; void reload(); }));
  box.querySelectorAll("[data-gbif-map]").forEach((b: any) => b.addEventListener("click", () => {
    const [lon, lat] = String(b.getAttribute("data-gbif-map")).split(",").map(Number);
    showGbifPoint(lon, lat);
  }));
  box.querySelectorAll("[data-gbif-area]").forEach((b: any) => b.addEventListener("click", async () => {
    const key = String(b.getAttribute("data-gbif-area")), x = [...g.rows, ...g.types].find((y) => y.key === key);
    const said = b.parentElement?.querySelector("[data-gbif-area-said]");
    if (!x || !x.place) return;
    b.disabled = true;
    if (said) said.textContent = " Looking…";
    const area = await areaOf(x.place, areaLookups, { careful: await placeKeptBack(row), country: (c) => countryName(c, "en") }).catch(() => null);
    b.disabled = false;
    if (state.report !== r) return;
    if (said) said.textContent = area ? ` ${area.tier === "country" ? "" : "Probably "}${area.label}` : " No area could be found.";
    if (area) void showAreas(String(row.key), groupAreas([{ area, list: [x.place!] }]), true);
  }));
}

// --- 2027-01-01: records without coordinates as areas (unmapped.ts) ----------------------------------------------------------------

let areasShown: { key: string; groups: AreaGroup[] } | null = null;
let labelPlacesLoad: Promise<void> | null = null;
const stateNames = new Map<string, Promise<any>>();
let townBasins: Promise<Map<string, string>> | null = null;
const areaAnswers = new Map<string, Promise<any>>();
const areaLookups: Lookups = {
  names: (code) => {
    if (!stateNames.has(code)) stateNames.set(code, fetchJsonWithTimeout(`/state-names/${code}.json`, 8000).catch(() => null));
    return stateNames.get(code)!;
  },
  ask: (params) => { // GBIF answers 429 when asked too fast; the same place is asked once
    const url = searchUrl(params), go = async () => {
      for (const wait of [1500, 4000, 9000]) try { return await gbifJson(url); } catch (_err) { await new Promise((done) => setTimeout(done, wait)); }
      return gbifJson(url);
    };
    if (!areaAnswers.has(url)) { const mine = go(); areaAnswers.set(url, mine); mine.catch(() => areaAnswers.delete(url)); }
    return areaAnswers.get(url)!;
  },
  basins: (points) => basinsOfPoints(points, "06"),
  town: async (name, code) => {
    await loadWorldNames();
    const id = (await (townBasins ??= fetchJsonWithTimeout("/river-towns.json", 15000).then(townsOf).catch(() => { townBasins = null; return new Map(); }))).get(townKey(name, code));
    return id ? { id, basin: basinNames?.world.get(id)?.name || name } : null;
  },
  rivers: async (code) => {
    await loadSearchNames(); // with the smaller rivers, the Mbiné
    if (!basinNames) return null;
    if (!basinNames.small) return riversOf(basinNames, code); // they did not come: not kept, so that the next record asks again
    if (!riversByCountry.has(code)) riversByCountry.set(code, riversOf(basinNames, code));
    return riversByCountry.get(code)!;
  },
  within: async (basins, states) => {
    const [land, each] = await Promise.all([placeShapes(states), shapesById(basins)]);
    return basins.filter((id) => each.has(id) && meet(each.get(id)!, land.flat()));
  },
};
const riversByCountry = new Map<string, Rivers>();
/** The hand table of old and wrong place names, once; without it the other ways still work. */
const labelPlaces = (): Promise<void> => (labelPlacesLoad ??= fetchJsonWithTimeout("/label-places.json", 8000).then((d: any) => usePlaces(d.places || [])).catch(() => { labelPlacesLoad = null; }));

/** How close may we come for this species? A river basin for a threatened or traded one, and while we cannot know. */
async function placeKeptBack(row: any): Promise<Care> {
  await labelPlaces();
  const key = String(row.key), listed = (c: any) => ["CR", "EN", "VU"].includes(String(c || "").toUpperCase());
  if (WITHHELD.includes(String(row.name))) return "country";
  if (!state.sensitive || sensitiveInfo(state.sensitive, key) || listed(row.iucn) || citesFor(row)) return "basin";
  if (Number(row.occurrence_count) > 0) return "";
  const u = await unmapped(key); // a species that is on no map is not in the release's list: its Red List status is here
  return !u || listed(u[3]) ? "basin" : "";
}

/** Shade the areas, the exact ones over the broad ones, under the dots. They go with the species. */
async function showAreas(key: string, groups: AreaGroup[], move: boolean, dots: Ring[] = []): Promise<void> {
  const map = state.mapInstance;
  if (!map || !state.usingMapLibre) return;
  const mine = { key, groups };
  areasShown = mine;
  const shapes = await Promise.all(groups.map(async ({ area }) => (area.tier === "basin" || area.tier === "river" ? [...(await shapesById(area.ids)).values()] : await placeShapes(area.ids)).flat() as Ring[]));
  if (areasShown !== mine) return;
  const features = groups.flatMap((g, i) => shapes[i].map((ring) => ({ type: "Feature", properties: { tier: g.area.tier, shade: shadeOf(g.records), rank: { country: 0, state: 1, river: 2, basin: 3 }[g.area.tier] },
    geometry: { type: "Polygon", coordinates: [ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring : [...ring, ring[0]]] } })));
  const data = { type: "FeatureCollection", features };
  const src = map.getSource("no-point");
  if (src) src.setData(data);
  else {
    map.addSource("no-point", { type: "geojson", data });
    const ids: any = state.mapLayerIds, dots = [...(ids.speciesBins || []), ...(ids.groupBins || []), ...(ids.bins || []), ...(ids.occurrences || [])];
    const before = map.getStyle().layers.find((l: any) => dots.includes(l.id))?.id;
    map.addLayer({ id: "no-point-fill", type: "fill", source: "no-point", filter: ["!=", ["get", "tier"], "country"], layout: { "fill-sort-key": ["get", "rank"] }, paint: { "fill-color": "#a21caf", "fill-opacity": ["match", ["get", "shade"], ...SHADES.slice(1).flatMap(([, , o], i) => [i + 1, o]), SHADES[0][2]] as any } }, before);
    for (const [id, tiers, width, dash] of [["country", ["country"], 2.4, [0.01, 2]], ["river", ["river", "state"], 1.6, [3, 1.5]], ["basin", ["basin"], 2, null]] as [string, string[], number, number[] | null][]) // the outline: how exact
      map.addLayer({ id: `no-point-line-${id}`, type: "line", source: "no-point", filter: ["in", ["get", "tier"], ["literal", tiers]], layout: { "line-join": "round", "line-cap": id === "country" ? "round" : "butt" }, paint: { "line-color": "#701a75", "line-width": width, ...(dash ? { "line-dasharray": dash } : {}) } }, before);
  }
  renderMapKey();
  syncAreaButtons();
  const close = shapes.filter((x, i) => x.length && groups[i].area.tier !== "country"), rings = close.length || dots.length ? [...close, ...(dots.length ? [dots] : [])] : shapes.filter((x) => x.length); // the countries only when there is nothing closer
  if (!move || !rings.length) return;
  const box = map.getContainer(), [lon, lat, z] = viewOfShapes(rings, box.clientWidth, box.clientHeight).split(",").map(Number);
  map.easeTo({ center: [lon, lat], zoom: Math.min(z, NEAREST.sensitive), duration: 800 });
}

function clearAreas(): void {
  if (!areasShown) return;
  areasShown = null;
  state.mapInstance?.getSource("no-point")?.setData({ type: "FeatureCollection", features: [] });
  renderMapKey();
  syncAreaButtons();
}
function syncAreaButtons(): void {
  const b = getEl("np-all");
  if (b) { const on = Boolean(areasShown && areasShown.groups.length === Number(b.dataset.n)); b.textContent = on ? "Hide them on the map" : "Show them all on the map"; b.setAttribute("aria-pressed", String(on)); }
}
const areaRecords = (): number => (areasShown ? areasShown.groups.reduce((n, g) => n + g.records, 0) : 0);
function areasKeyHtml(): string {
  if (!areasShown) return "";
  const n = areaRecords(), tiers = new Set<string>(areasShown.groups.map((g) => g.area.tier)), shades = new Set(areasShown.groups.filter((g) => g.area.tier !== "country").map((g) => shadeOf(g.records)));
  const item = (t: string, words: string) => (tiers.has(t) ? `<div><span class="np-swatch np-${t}" aria-hidden="true"></span>${words}</div>` : "");
  return `<div class="mk-areas"><div><strong>Areas, not points</strong> <button type="button" class="link-btn" data-np-hide>Hide</button></div>
    ${shades.size ? `<div class="np-shades">Records: ${SHADES.map(([, words], i) => (shades.has(i) ? `<span><span class="np-swatch np-plain np-n${i}" aria-hidden="true"></span>${words}</span>` : "")).join(" ")}</div>` : ""}
    ${item("basin", "River basin")}${item("river", "River named on the label")}${item("state", "State or province")}${item("country", "Country only, not shaded")}<small>${escapeHtml(n.toLocaleString("en-US"))} record${n === 1 ? "" : "s"} without coordinates</small></div>`;
}

const FEW_POINTS = 25; // a species with no more mapped records than this shows its areas by itself (owner: "the default view with specimens with light records"); half of all species
const SOME_POINTS = 250; // up to here when more of its records have no coordinates than have: Fp. gardneri, 42 mapped of 372
const MOST_READ = 900;
const FEW_PLACES = 24; // questions to GBIF before the reader asks for more
const AT_ONCE = 6; // after so many answers the list and the map are drawn anew
/** "Records without coordinates" on a species page. */
async function fillAreas(row: any, r: any, bare: boolean): Promise<void> {
  const key = String(row.key), box = () => (state.report === r ? getEl("sr-areas") : null);
  const gone = (why = "") => { const el = box(); if (el) { if (why) el.innerHTML = `<h3>Records without coordinates</h3><p class="muted-note">${escapeHtml(why)}</p>`; else el.remove(); } };
  const careful = await placeKeptBack(row).catch((): Care => "country");
  const base = taxonParams(row.key, state.keyType), only: [string, string][] = bare ? [] : [["hasCoordinate", "false"]];
  let doc: any;
  try { doc = await areaLookups.ask([...base, ...only, ["occurrenceStatus", "PRESENT"], ["limit", "300"]]); } catch (_err) { gone("GBIF could not be reached."); return; }
  const rows: any[] = [...((doc && doc.results) || [])];
  for (let at = 300; at < Math.min(Number(doc?.count) || 0, MOST_READ); at += 300) { // GBIF gives 300 records an answer
    const more = await areaLookups.ask([...base, ...only, ["occurrenceStatus", "PRESENT"], ["limit", "300"], ["offset", String(at)]]).catch(() => null);
    if (!more?.results?.length) break;
    rows.push(...more.results);
  }
  const raw = rows.filter((x: any) => withoutPoint(x, GUESSED_FROM)), total = bare ? raw.length : Number(doc?.count) || 0;
  if (!box()) return;
  if (!raw.length) { gone(); return; }
  const all: NoPoint[] = raw.map(noPoint), other = all.filter((p) => !p.skip && otherFish(key, p) >= 0), list = all.filter((p) => !p.skip && !other.includes(p)), places = placesOf(list);
  const found = new Map<NoPoint[], Area | null>();
  let asked = 0;
  const country = (c: string) => countryName(c, "en");
  /** Read the next places, a few at a time; the rest stay at what the record itself names. */
  const look = async (upTo: number) => {
    const todo = places.slice(asked, upTo);
    asked = Math.min(places.length, Math.max(asked, upTo));
    const one = async () => { for (let p = todo.shift(); p; p = todo.shift()) found.set(p, await areaOf(p[0], areaLookups, { careful, country }).catch(() => null)); };
    await Promise.all([one(), one()]);
    for (const p of places) if (!found.has(p)) found.set(p, await areaOf(p[0], areaLookups, { careful, country, far: false }).catch(() => null));
  };
  const beyond = total - raw.length;
  const points = Number(row.occurrence_count) || 0, light = !bare && (points <= FEW_POINTS || (points <= SOME_POINTS && total > points));
  const draw = (groups: AreaGroup[], stray: AreaGroup[], busy = false) => {
    const el = box();
    if (!el) return;
    const left = careful === "country" ? 0 : places.slice(asked).filter((p) => p[0].words).length, homeless = [...found].filter(([, a]) => !a).reduce((n, [p]) => n + p.length, 0);
    const mine = Boolean(areasShown && areasShown.key === key);
    el.innerHTML = `<h3>Records without coordinates <span class="muted">(${escapeHtml(total.toLocaleString("en-US"))})</span></h3>
      <p>${groups.length ? "No point can be drawn for them, but their labels say where to look:" : "Their labels do not even name a country."}</p>
      ${groups.length ? `<div class="btn-row"><button type="button" class="btn btn-small btn-primary" id="np-all" data-n="${groups.length}" aria-pressed="false">Show them all on the map</button></div>` : ""}
      ${areasHtml(groups, escapeHtml)}${strayHtml(stray, escapeHtml)}${otherFishHtml(key, other, country, escapeHtml)}
      ${busy ? `<p class="muted-note" role="status">Asking GBIF where the places on the labels lie…</p>` : left ? `<p><button type="button" class="link-btn" id="np-more">Look up ${left} more place name${left === 1 ? "" : "s"}</button></p>` : ""}
      <p class="muted-note">${escapeHtml([leftOutLine(all, homeless), beyond > 0 ? `The first ${raw.length} of ${total.toLocaleString("en-US")} records were read.` : "", groups.length ? AREAS_NOTE : "", groups.length ? { "": "", basin: CAREFUL_NOTE, country: WITHHELD_NOTE }[careful] : ""].filter(Boolean).join(" "))}</p>`;
    getEl("np-all")?.addEventListener("click", () => { if (areasShown && areasShown.groups.length === groups.length) clearAreas(); else { shaded = groups; void showAreas(key, groups, true); besideMap(); } });
    el.querySelectorAll("[data-np-area]").forEach((b: any) => b.addEventListener("click", () => { void showAreas(key, [groups[Number(b.getAttribute("data-np-area"))]], true); besideMap(); }));
    getEl("np-more")?.addEventListener("click", async (e: any) => { e.currentTarget.disabled = true; e.currentTarget.textContent = "Looking…"; await look(asked + 2 * FEW_PLACES); const [again, odd] = await sorted(); draw(again, odd); if (areasShown && areasShown.key === key) void showAreas(key, again, false); });
    if (mine) syncAreaButtons();
  };
  const groupsNow = () => groupAreas([...found].map(([list, area]) => ({ area, list })));
  const mapped = Object.fromEntries(bare ? [] : speciesCountries(key).map((c: any) => [c.code, c.count]));
  const rings = async (codes: string[]) => (await placeShapes(codes)).flat() as Ring[];
  /** The areas to shade, and the countries that look like a slip. */
  const sorted = async (): Promise<[AreaGroup[], AreaGroup[]]> => {
    const every = groupsNow(), stray = await strayCountries(every, mapped, async (a, b) => gap(await rings(a), await rings(b)));
    return [every.filter((g) => !stray.includes(g)), stray];
  };
  // First what the labels alone say, then closer and closer while GBIF takes its time with the places. Owner, 2027-01-01: "does it make
  // sense to shade these? esp with species with no gbif coordinates?" A species without a point, or with few, is shaded from the first list on, unless
  // the reader hides it; one with many points keeps the button, so that the shading does not bury its dots.
  let shaded: AreaGroup[] | null = null, ours = false, touched = false; // `ours`: the map goes to the areas by itself, until the reader moves it
  const map = state.mapInstance, byHand = (e: any) => { if (e?.originalEvent) touched = true; };
  const fit = bare ? null : speciesFitBox([row], row.bbox, "species"), dots: Ring[] = fit ? [[[fit[0], fit[1]], [fit[2], fit[1]], [fit[2], fit[3]], [fit[0], fit[3]]]] : [];
  const upTo = careful === "country" || !places.some((p) => p[0].words) ? 0 : Math.min(FEW_PLACES, places.length);
  for (let n = 0; ; n = Math.min(upTo, n + AT_ONCE)) {
    await look(n);
    if (!box()) { map?.off("movestart", byHand); return; }
    const [groups, stray] = await sorted(), all = Boolean(areasShown && areasShown.key === key && areasShown.groups === shaded), first = (bare || light) && !embedMode && !shaded && groups.length > 0;
    draw(groups, stray, n < upTo);
    if (first) { map?.on("movestart", byHand); ours = !state.initialView?.camera; }
    if (first || all) { shaded = groups; void showAreas(key, groups, ours && !touched && (first || n >= upTo), dots); }
    if (n >= upTo) { map?.off("movestart", byHand); return; }
  }
}
/** On a phone the report lies over the map. */
function besideMap(): void { if (window.innerWidth <= 700) closeReportDrawer(); }

/** A ring where a GBIF record lies (it may be outside this map's release: excluded, newer, or far off). */
function showGbifPoint(lon: number, lat: number): void {
  const map = state.mapInstance;
  if (!map || !Number.isFinite(lon) || !Number.isFinite(lat)) return;
  const data = { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [lon, lat] } }] };
  const src = map.getSource("gbif-pick");
  if (src) src.setData(data);
  else {
    map.addSource("gbif-pick", { type: "geojson", data });
    map.addLayer({ id: "gbif-pick-ring", type: "circle", source: "gbif-pick",
      paint: { "circle-radius": 11, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#be123c", "circle-stroke-width": 3 } });
  }
  map.flyTo({ center: [lon, lat], zoom: Math.max(map.getZoom(), nearestFor(state.selection)) });
}

/** 2026-12-13: /?lat=<lat>&lon=<lon>: fly there, mark the spot and open the river basin it lies in (the map's own
 * basin level). The parameters are then dropped from the address so the shared view stays tidy. */
// --- 2026-12-13: autoplay demo (demo=1 or demo=genus:…) ---------------------------------------------------------

let demoRun = 0;
let demoChanging = false; // the demo's own changes are not saved as the visitor's choices

function demoBox(): HTMLElement | null {
  let el = getEl("demo-caption");
  const host = document.querySelector(".map-viewport");
  if (!el && host) {
    el = document.createElement("div");
    el.id = "demo-caption";
    el.className = "demo-caption";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    host.appendChild(el);
  }
  return el;
}

// 2026-12-14: Pause / Next while a tour plays (the visitor reads at their own pace; Next while paused steps by hand)
let demoPaused = false;
let demoSkips = 0;
let demoBackRequested = false; // 2026-12-14: ‹ Back: the step before this one
let demoMonthPlaying = false; // the tour is pressing Play on the months (paused with the tour)

/** 2026-12-15: a How do I…? tour's caption is a bar along the bottom; the page above it (map, panels, drawers,
 * dialogs) ends at the bar, so the caption covers none of the tools the tour opens. */
let demoBarObserver: ResizeObserver | null = null;
function setDemoBar(el: HTMLElement | null): void {
  const set = () => {
    const h = el && el.isConnected && document.body.classList.contains("demo-dock") ? Math.ceil(el.getBoundingClientRect().height) : 0;
    const was = document.documentElement.style.getPropertyValue("--demo-bar");
    document.documentElement.style.setProperty("--demo-bar", `${h}px`);
    if (was !== `${h}px` && state.mapInstance && state.usingMapLibre) { try { state.mapInstance.resize(); } catch (_e) { /* not ready */ } }
  };
  if (el && !demoBarObserver && typeof ResizeObserver !== "undefined") {
    demoBarObserver = new ResizeObserver(set);
    demoBarObserver.observe(el);
  }
  set();
}

function demoCaption(text: string, n: number, total: number, done: boolean): void {
  const el = demoBox();
  if (!el) return;
  el.classList.toggle("demo-done", done);
  // the buttons come first, so they stay in one place whatever the caption says
  el.innerHTML = `<span class="demo-step">${done ? "Demo" : `${n} / ${total}`}</span>`
    + (done ? "" : `<span class="demo-ctl"><button type="button" class="btn btn-small btn-ghost" data-demo="back"${n <= 1 ? " disabled" : ""}>‹ Back</button>`
      + `<button type="button" class="btn btn-small btn-ghost" data-demo="pause" aria-pressed="${demoPaused}">${demoPaused ? "▶ Resume" : "❚❚ Pause"}</button>`
      + `<button type="button" class="btn btn-small btn-ghost" data-demo="next">Next ›</button>`
      + `<button type="button" class="btn btn-small btn-ghost" data-demo="stop">Stop</button></span>`)
    + `<span class="demo-text">${escapeHtml(text)}</span>`
    + (done ? `<button type="button" class="btn btn-small" data-demo="replay">Replay</button><button type="button" class="btn btn-small btn-ghost" data-demo="close" aria-label="Hide the demo caption">✕</button>` : "");
  el.querySelector('[data-demo="replay"]')?.addEventListener("click", () => { window.location.href = demoReplayHref(); });
  // 2026-12-15: How do I…? tours, and stories on a phone, dock the caption as a bar the page ends above
  const dock = document.body.classList.contains("demo-how") || (embedMode && window.innerWidth <= 480);
  document.body.classList.toggle("demo-dock", dock);
  setDemoBar(dock ? el : null);
  el.querySelector('[data-demo="close"]')?.addEventListener("click", () => { el.remove(); document.body.classList.remove("demo-dock"); setDemoBar(null); });
  el.querySelector('[data-demo="stop"]')?.addEventListener("click", () => { demoPaused = false; stopPlayback(); stopDemo("Demo stopped: the map is yours."); });
  el.querySelector('[data-demo="next"]')?.addEventListener("click", () => { demoSkips++; });
  el.querySelector('[data-demo="back"]')?.addEventListener("click", () => { demoBackRequested = true; demoSkips++; });
  // 2026-12-14: a hover label of the dots under the pointer would sit behind the caption
  el.addEventListener("pointerenter", () => document.querySelectorAll(".maplibregl-popup.species-tip:not(.dot-pick)").forEach((x) => x.remove()));
  const pause = el.querySelector('[data-demo="pause"]') as HTMLElement | null;
  pause?.addEventListener("click", () => {
    demoPaused = !demoPaused;
    pause.textContent = demoPaused ? "▶ Resume" : "❚❚ Pause";
    pause.setAttribute("aria-pressed", String(demoPaused));
    if (demoMonthPlaying) {
      if (demoPaused) stopPlayback();
      else if (!state.playTimer) getEl("month-play")?.click();
    }
  });
}

// --- 2026-12-22: the left panel's folds -----------------------------------------------------------------------------

const FOLDS_KEY = "bm.folds";
const FOLD_LAYERS: Record<string, [string, string][]> = {
  "fold-terrain": [["toggle-hillshade", "hillshade"], ["toggle-terrain3d", "3D"], ["toggle-elevation", "elevation colors"]],
  "fold-layers": [["toggle-huc8", "US watersheds"], ["toggle-rivers", "rivers"], ["toggle-lakes", "lakes"], ["toggle-springs", "springs"]],
};

/** Open every fold around an element, for a tour or a button that points into one. */
function openFolds(el: Element | null): void {
  for (let d = el ? el.closest("details") : null; d; d = d.parentElement ? d.parentElement.closest("details") : null) d.open = true;
}

/** What is on inside each fold, beside its title. */
function renderFolds(): void {
  for (const id of Object.keys(FOLD_LAYERS)) {
    const note = getEl(id)?.querySelector(".fold-on");
    if (!note) continue;
    const on = FOLD_LAYERS[id].filter(([box]) => (getEl(box) as any)?.checked).map(([, name]) => name);
    if (id === "fold-terrain" && state.basemap !== BASEMAPS[0].id) {
      const sel: any = getEl("select-basemap");
      on.push(sel && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent.replace(/\s*\(.*$/, "").toLowerCase() : "another background");
    }
    if (id === "fold-layers" && !state.showBasins) on.unshift("basins off");
    const text = on.length ? `· ${on.join(", ")}` : "";
    if (note.textContent !== text) note.textContent = text;
  }
}

/** Folds stay as this visitor left them. */
function bindFolds(): void {
  let saved: any = {};
  try { saved = JSON.parse(window.localStorage.getItem(FOLDS_KEY) || "{}") || {}; } catch (_err) { saved = {}; }
  document.querySelectorAll<HTMLDetailsElement>(".layer-fold, .card-fold").forEach((d) => {
    if (saved[d.id] === true) d.open = true;
    d.querySelector("summary")?.addEventListener("click", () => setTimeout(() => { // the visitor's click, not a tour's
      saved[d.id] = d.open;
      try { window.localStorage.setItem(FOLDS_KEY, JSON.stringify(saved)); } catch (_err) { /* private mode */ }
    }, 0));
  });
  document.querySelector(".sidebar")?.addEventListener("change", () => setTimeout(renderFolds, 0));
}

/** Wait ``ms`` of tour time: still while paused, cut short by Next or by the tour ending. */
async function tourWait(ms: number, alive: () => boolean): Promise<void> {
  const skips = demoSkips;
  let left = ms;
  while (left > 0 && alive() && demoSkips === skips) {
    await demoSleep(100);
    if (!demoPaused) left -= 100;
  }
}

/**
 * 2026-12-14 (How do I…? tours): press the site's own buttons and fill its own boxes, as a visitor would. Each element
 * is outlined a moment before it is pressed, so the viewer sees what was used. Returns a short note when something
 * could not be done (an element not on the page, a sample file missing), else "".
 */
async function runTourUi(actions: UiAction[], alive: () => boolean): Promise<string> {
  for (const a of actions) {
    if (!alive()) return "";
    if ("wait" in a) { await tourWait(a.wait, alive); continue; }
    const sel = "click" in a ? a.click : "select" in a ? a.select : a.fill;
    const node = document.querySelector(sel) as HTMLElement | null;
    if (!node) return "this tool is not on this page";
    // 2026-12-15: a step that uses the controls panel shows it first (a framed tour starts with it hidden)
    if (node.closest(".sidebar") && document.body.classList.contains("hide-left")) {
      revealPanel("left");
      await tourWait(450, alive);
    }
    openFolds(node);
    node.scrollIntoView({ block: "nearest", behavior: "smooth" });
    node.classList.add("demo-press");
    await tourWait(700, alive);
    node.classList.remove("demo-press");
    if ("click" in a) {
      node.click();
    } else if ("select" in a) {
      const box = node as unknown as HTMLSelectElement;
      if (![...box.options].some((o) => o.value === a.value)) return "this map has no such layer";
      box.value = a.value;
      box.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      let text = a.text || "";
      if (a.sample) {
        try {
          const r = await fetch(`/samples/${encodeURIComponent(a.sample)}`);
          if (!r.ok) throw new Error(String(r.status));
          text = await r.text();
        } catch (_err) {
          return "the sample file could not be loaded";
        }
      }
      (node as HTMLTextAreaElement).value = text;
      node.dispatchEvent(new Event("input", { bubbles: true }));
      node.dispatchEvent(new Event("change", { bubbles: true })); // year boxes act on change
    }
    await tourWait(500, alive);
  }
  return "";
}

function stopDemo(text: string): void {
  if (!getEl("demo-caption")) return;
  demoRun++;
  demoCaption(text, 0, 0, true);
}

/** The page's first address with the tour switched on (Replay; a tour started from the button keeps its group). */
let demoSpecUsed = "1";
function demoReplayHref(): string {
  try {
    const u = new URL(demoStartHref);
    if (!u.searchParams.get("demo")) u.searchParams.set("demo", demoSpecUsed);
    return u.toString();
  } catch (_err) {
    return demoStartHref;
  }
}

/** 2026-12-14: the other maps shown on this one (ov=), each with its GBIF download DOI, in the Cite panel. */
function overlayCiteHtml(): string {
  const ovs = state.overlaySel.map((id) => state.overlays.get(id)).filter(Boolean) as any[];
  if (!ovs.length) return "";
  return `<p class="muted-note"><strong>Also on this map:</strong></p><ul class="cite-overlays">${ovs.map((ov) => `<li>${overlaySwatch(ov.colour, escapeHtml)}${escapeHtml(ov.title)}${ov.doi
    ? ` <a href="https://doi.org/${escapeHtml(ov.doi)}" target="_blank" rel="noopener noreferrer">GBIF DOI ${escapeHtml(ov.doi)}</a>` : ""}</li>`).join("")}</ul>`;
}

/** 2026-12-13: Cite in every embed's bar: the citation for this view (release, GBIF DOI, sources, date), to copy. */
function addCiteButton(bar: Element): void {
  if (embedCompact) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "embed-cite-btn";
  btn.className = "embed-tour-btn embed-cite-btn";
  btn.textContent = "Cite";
  btn.title = "How to cite this map";
  btn.setAttribute("aria-expanded", "false");
  const panel = document.createElement("div");
  panel.id = "embed-cite";
  panel.className = "embed-layers embed-cite hidden";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Cite this map");
  const open = (on: boolean) => {
    panel.classList.toggle("hidden", !on);
    btn.setAttribute("aria-expanded", String(on));
    if (!on) return;
    const all = onOpeningView();
    const text = all ? citationOfAll(state.manifest, state.datasets.length, fullMapUrl(viewLink(false)), isoDate(new Date())) : citationText(state.manifest, state.dataset ? state.dataset.title : "", fullMapUrl(viewLink(false)), isoDate(new Date()));
    panel.innerHTML = `<div class="embed-layers-head"><strong>Cite this map</strong><button type="button" class="btn btn-small btn-ghost" data-cite="close" aria-label="Close">✕</button></div>
      <pre class="embed-cite-text">${escapeHtml(text)}</pre>
      ${all ? "" : `<p class="muted-note">The GBIF download DOI identifies the exact records behind this release.</p>`}${overlayCiteHtml()}
      <button type="button" class="btn btn-small" data-cite="copy">Copy</button> <span class="muted-note" data-cite="status" aria-live="polite"></span>
      ${all ? "" : `<p class="cite-files">${citeFilesHtml(state.manifest, state.dataset ? state.dataset.title : "", fullMapUrl(viewLink(false)), isoDate(new Date()))}</p>`}`;
    panel.querySelector('[data-cite="close"]')?.addEventListener("click", () => open(false));
    panel.querySelector('[data-cite="copy"]')?.addEventListener("click", async () => {
      const st = panel.querySelector('[data-cite="status"]');
      try { await navigator.clipboard.writeText(text); if (st) st.textContent = "Copied."; } catch (_err) { if (st) st.textContent = "Select the text above to copy it."; }
    });
  };
  btn.addEventListener("click", () => open(panel.classList.contains("hidden")));
  const doi = bar.querySelector("#embed-doi");
  if (doi && doi.nextSibling) bar.insertBefore(btn, doi.nextSibling);
  else bar.appendChild(btn);
  bar.parentElement?.appendChild(panel);
}

/** 2026-12-13: the ▶ Tour button in every embed's bar (off until pressed; demo= links play by themselves). */
function addTourButton(bar: Element): void {
  if (embedCompact || demoButtonOff(location.search)) return; // demo=0: the embed's owner switched it off
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "embed-tour-btn";
  btn.className = "embed-layers-btn embed-tour-btn";
  btn.textContent = "▶ Tour";
  btn.title = "Show what this map can do, step by step";
  btn.addEventListener("click", () => {
    const sel: any = state.selection;
    const taxon = sel && ["family", "genus", "species"].includes(sel.kind) ? { kind: sel.kind, label: sel.label } : null;
    demoSpecUsed = taxon ? `${taxon.kind}:${taxon.label}` : "1";
    void startDemo({ taxon }, true);
  });
  const layers = bar.querySelector("#embed-layers-btn");
  if (layers && layers.nextSibling) bar.insertBefore(btn, layers.nextSibling);
  else bar.insertBefore(btn, bar.firstChild);
}

/** Scroll the details panel to a card the demo just filled (it may sit below the group's card). */
function demoReveal(id: string): void {
  const el = getEl(id);
  openFolds(el);
  const card = el ? (el.closest(".panel-card, .card, section") as HTMLElement | null) || el : null;
  if (card) scrollWithin(card);
}

/**
 * 2026-12-15 (phones, the main site): the header's release, DOI, Submit Observation and sign-in fold into a ☰ menu;
 * Search and Layers buttons on the map go straight to those controls below it; a "Back to the map" button shows while
 * the map is scrolled away. The CSS decides when these show (max-width 700px).
 */
// --- 2026-12-15: one search box in the header (globalsearch.ts) ------------------------------------------------

let gsReady = false;

// --- 2026-12-25: a group and a place in one line, "cichlids in Mexico" (groupplace.ts) ----------------------------

let otherPlaces: Sources["places"] | null = null;
let lakesLoad: Promise<any> | null = null;

let wholeRivers: any = null; // whole-rivers.json, once it is read
let wholeRiversLoad: Promise<any> | null = null;
/** Rivers with a page for all their basins together (data-pipeline/whole_rivers.py). */
function loadWholeRivers(): Promise<any> {
  wholeRiversLoad ??= fetchJsonWithTimeout("/whole-rivers.json", 15000).then((doc: any) => (wholeRivers = doc)).catch(() => { wholeRiversLoad = null; return null; });
  return wholeRiversLoad;
}

/** What the line is looked up in: every map's names and lists of places, this map's own from memory. */
async function filteredSources(): Promise<Sources> {
  const cur = state.dataset ? String(state.dataset.id) : "default";
  const inWords = (cc: string) => countryName(cc, navigator.language || "en");
  otherPlaces ??= placesReader((id) => { const d = state.datasets.find((x) => x.id === id); return d ? mapManifest(d) : Promise.resolve(null); },
    (path) => fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, path), 15000));
  const read = otherPlaces;
  return {
    datasets: state.datasets, search: searchTaxa, country: inWords,
    indexes: [{ id: cur, title: state.dataset ? String(state.dataset.title) : "", entries: state.taxonEntries }, ...(await loadOtherIndexes())],
    places: async (id, states) => (id === cur && state.countries && (!states || state.places) ? placesDoc() : read(id, states)),
    rivers: async (place, dataset) => {
      const d = state.datasets.find((x) => x.id === dataset);
      if (!dataset) {
        lakesLoad ??= fetchJsonWithTimeout("/lakes.json", 15000).catch(() => { lakesLoad = null; return null; });
        const [shores, whole] = await Promise.all([lakesLoad, loadWholeRivers(), loadWorldNames(), loadHucNames("06").catch(() => undefined)]);
        return askHits(basinNames, place, inWords, null, whole, shores).filter((h) => !h.small).map((h) => ({ ...h, url: pageOfHit(h) }));
      }
      basinMaps ??= fetchJsonWithTimeout("/basin-maps.json", 8000).catch(() => null);
      lakesLoad ??= fetchJsonWithTimeout("/lakes.json", 15000).catch(() => { lakesLoad = null; return null; });
      const [lakes, table] = await Promise.all([lakesLoad, basinMaps, loadWorldNames()]);
      // mapsWith always keeps the first map it is given: a stand-in takes that place
      return !d ? [] : askHits(basinNames, place, inWords, null, null, lakes).filter((h) => !h.small && mapsWith(table, [{ id: "", version: "" }, { id: d.id, version: d.version }], h.id).length > 1);
    },
  };
}

/** A map of a group in a place: on the open map at once, otherwise its own address. */
function openFiltered(act: any): void {
  const cur = state.dataset ? state.dataset.id : "default";
  const taxa: { kind: string; label: string }[] = act.taxa || [];
  const chosen = taxa.length ? selectionOfView({ taxon: taxa[0], moreTaxa: taxa.slice(1), groupLabel: act.label }) : null;
  if (act.dataset !== cur || !act.codes || !state.usingMapLibre || !state.viewReady || !state.countries || (taxa.length && !chosen) || !placeFilterAvailable(act.codes)) {
    const url = safeUrl(String(act.url || ""), window.location.origin);
    if (url) window.location.assign(url);
    return;
  }
  leaveOpeningView();
  if (chosen || state.selection) applySelection(chosen);
  setPlaceFilter(act.codes, "only", true);
}

function initGlobalSearch(): void {
  const input: any = getEl("gsearch-q");
  const box = getEl("gsearch-results");
  const wrap = getEl("gsearch");
  const btn = getEl("gsearch-btn");
  if (!input || !box || !wrap || gsReady) return;
  gsReady = true;
  let items: GsItem[] = [];
  let active = -1;
  let seq = 0;
  let timer: any = null;
  let filtered: { q: string; found: Found | null } = { q: "", found: null }; // 2026-12-25: maps of a group in a place, for the line typed
  let looking = ""; // the line whose maps are being counted
  let picked = ""; // the row chosen with the arrow keys
  let off: { q: string; name: string | null } = { q: "", name: null }; // 2026-12-31: a fish that no map has
  let genera: GenusNames | null = null; // 2027-01-01: every genus by name, for its page
  const currentId = () => (state.dataset ? state.dataset.id : "default");
  let hucUnits: any = null; // 2026-12-21: the HUC-8 list, loaded the first time a query may name a watershed
  const reachesUS = () => Boolean(hucShared && Array.isArray(hucShared.levels) && hucShared.levels.length
    && mayBeUS((state.manifest as any)?.spatial_coverage?.bbox));
  const kbd = getEl("gsearch-kbd");
  if (kbd) kbd.textContent = searchKeyHint((navigator as any).userAgentData?.platform || navigator.platform || navigator.userAgent);
  const setPhone = (on: boolean) => {
    document.body.classList.toggle("gsearch-open", on);
    btn?.setAttribute("aria-expanded", on ? "true" : "false");
    if (on) setTimeout(() => input.focus(), 0);
  };
  const close = () => {
    box.classList.add("hidden");
    box.innerHTML = "";
    document.body.classList.remove("gs-list-open");
    input.setAttribute("aria-expanded", "false");
    active = -1;
  };
  /** 2026-12-28: the list stays on the screen, and in a narrow window left of the zoom buttons. */
  const place = () => {
    box.style.left = "";
    if (window.innerWidth <= 700) return; // a row of its own under the header
    const over = box.getBoundingClientRect().right - (window.innerWidth - (window.innerWidth <= 1060 ? 60 : 8));
    if (over > 0) box.style.left = `${Math.max(8 - wrap.getBoundingClientRect().left, -over)}px`;
  };
  const render = (q: string, pending: boolean) => {
    if (!q.trim()) { close(); return; }
    let i = 0;
    const html = arrange(items).map((g) => `<div class="gs-group" role="presentation"><div class="gs-group-title">${escapeHtml(g.title)}</div>${g.items.map((it) => {
      const n = i++;
      return `<button type="button" role="option" class="gs-item${n === active ? " active" : ""}" data-gi="${n}" aria-selected="${n === active}">
        <span class="gs-label">${it.italic ? `<em>${escapeHtml(it.label)}</em>` : escapeHtml(it.label)}</span>
        <span class="gs-detail">${escapeHtml(it.detail)}</span></button>`;
    }).join("")}</div>`).join("");
    const said = (filtered.q === q && filtered.found?.note) || (!pending && !items.some((it) => it.group === "species") ? codeNote(q) : "");
    const counting = looking === q && !pending;
    box.innerHTML = (pending || counting ? `<p class="gs-note" role="status">${counting ? "Counting the records there…" : "Looking in every map. Better matches may follow…"}</p>` : "")
      + (said ? `<p class="gs-note" role="status">${escapeHtml(said)}</p>` : "") + html + (pending || counting ? ""
      : html || said ? "" : `<p class="gs-note" role="status">${escapeHtml(nothingFound(q, off.q === q.trim() ? off.name : null))}</p>`);
    if (!pending && !counting && !said && q.trim().length >= 3 && off.q !== q.trim() && !items.some((i) => !i.guess && i.group !== "localities")) {
      const mine = seq, line = q.trim();
      void loadFishNames().then((doc) => { off = { q: line, name: offMap(line, doc) }; if (mine === seq) { compute(q, otherIndexes); render(q, false); } });
    }
    box.classList.remove("hidden");
    document.body.classList.add("gs-list-open");
    place();
    input.setAttribute("aria-expanded", "true");
    box.querySelectorAll("[data-gi]").forEach((el: any) => el.addEventListener("mousedown", (ev: any) => {
      ev.preventDefault();
      choose(Number(el.getAttribute("data-gi")));
    }));
  };
  const compute = (q: string, groups: any[] | null) => {
    const cur = currentId();
    const every = onOpeningView(); // no map is "this map" there: each is named
    const hereTitle = every && state.dataset ? String(state.dataset.title) : "this map";
    const here = searchTaxa(state.taxonEntries, q, 8).map((h: any) => ({ datasetId: cur, datasetTitle: hereTitle, kind: h.kind, label: h.label, detail: h.detail, hint: h.hint }));
    const early = !groups && state.datasets.length > 1; // 2026-12-25: "Salmo" showed Melanorivulus salmonicaudus alone until the other maps had answered
    const ranked = rankHits([...(early ? here.filter((h: any) => sureHit(h, q)) : here), ...(groups ? otherHits(groups, searchTaxa, q, PER_MAP, 1200) : [])], q);
    // 2026-12-26: "Radaella kunzi" is on no list; with every map read, what it may stand for (oldpairs.ts)
    const rows = speciesInMaps(groups || state.datasets.length < 2 ? withGuesses(ranked, [{ id: cur, title: hereTitle, entries: state.taxonEntries }, ...(groups || [])], q) : ranked, 6);
    const linkOf = (id: string, kind: string, label: string) => otherLink({ datasetId: id, datasetTitle: "", kind, label, detail: "" }, window.location.href);
    const qt = q.trim();
    const places = (every ? allPlaces : state.countries) && qt.length >= 2
      ? placeItems(browsePlaces(placesShown(), "", qt, (code: string) => countryName(code, navigator.language || "en")), 4, every ? (code) => placeUrl([code]) : undefined) : [];
    // over all fishes it is not offered: only one map's place names can be searched at a time
    const loc: GsItem[] = !every && localitySpec() && qt.length >= 3 ? [{ group: "localities", label: `Find “${qt}” in the place names of this map's records`,
      detail: "the place text publishers wrote on its GBIF records", act: { type: "locality", q: qt } }] : [];
    const sheds = hucUnits && wantsWatersheds(qt, reachesUS()) ? watershedItems(searchUnits(hucUnits, qt, 4), 4) : [];
    const inWords = (cc: string) => countryName(cc, navigator.language || "en");
    const whole = state.levels.some((l) => l.key === "03") ? wholeBasins(basinNames, qt, inWords, 1) : []; // a great river as a whole first
    const named = namedRivers(basinNames, qt, inWords, wholeRivers, state.levels.some((l) => l.key === "03")); // 2026-12-28: "Mississippi", "Tennessee" itself: first of all
    const town = riverAtTown(basinNames, qt, inWords).map((h) => ({ ...h, best: 1 })); // 2026-12-31: "Mekong at Pakse" (searchhelp.ts)
    if (!named.length) named.push(...town, ...(town.length ? [] : reachesNamed(basinNames, qt, inWords, ranked.filter((h) => h.kind === "common").map((h) => h.label))));
    const besides = whole.filter((h) => !named.some((n) => n.label === h.label));
    const rivers = [...named, ...besides, ...basinItems(basinNames, qt, state.levels.find((l) => l.primary)?.key ?? "06", 6 - besides.length, inWords).filter((h) => !named.some((n) => n.label === h.label))];
    if (town.length && filtered.q === q) filtered.found = null;
    const line = filtered.q === q ? filtered.found : null;
    const asked = !town.length && Boolean(mayBeFiltered(qt, inWords)?.said); // a line, not a name: no nearest river, no search in the place names
    if (!rivers.length && !rows.length && !places.length && groups && !asked && !codeNote(qt)) { // 2026-12-25: "Danbue", "Misissippi"
      const near = nearNames(basinNames, qt, 1)[0];
      if (near) rivers.push(...[...wholeBasins(basinNames, near, inWords, 1), ...basinItems(basinNames, near, "06", 4, inWords)]
        .map((h, i) => (i ? h : { ...h, detail: `Nothing is called “${qt}”; the nearest name is ${near}. ${h.detail}` })));
    }
    const maps = (line?.items || []).map((it) => ({ ...it, after: !line!.said && rows.some((h) => sureHit(h, qt)) }));
    const orders = groups ? rankHitsOf(qt, familyOrders, [{ id: cur, title: String(state.dataset?.title || ""), entries: state.taxonEntries }, ...groups]) : [];
    const known = off.q === qt && off.name; // a chance likeness is no answer for a fish known by name
    const all = [...maps, ...orders, ...withGenusPages(speciesItems(rows, cur, linkOf, 6, every).filter((i) => !known || !i.guess), qt, groups ? genera : null, false), ...pageHits(qt, 4), ...mapHits(state.datasets, qt, every ? "" : cur, 4), ...places, ...rivers, ...sheds,
      ...storyHits(STORY_GROUPS, (id: string) => storyById(id)?.title || "", qt, 3), ...(asked ? [] : loc)];
    items = arrange(markBest(all, qt)).flatMap((g) => g.items);
    // while other maps are still being read, no row is chosen for you: Enter waits for the best one
    const kept = picked ? items.findIndex((i) => `${i.group} ${i.label}` === picked) : -1; // 2026-12-28: the row the arrow keys chose stays chosen
    if (kept >= 0) active = kept;
    else if (active >= items.length || active < 0) active = items.length && looking !== q && (groups || q.trim().length < 3 || state.datasets.length < 2) ? 0 : -1;
  };
  const choose = (n: number) => {
    const it = items[n];
    if (!it) return;
    seq++; // answers still on their way do not open the list again
    clearTimeout(timer);
    close();
    input.blur();
    setPhone(false);
    const a = it.act || {};
    if (a.type === "filtered") {
      if (getEl("river-ask")) { closeQuestion(); markTourSeen(); }
      openFiltered(a);
      return;
    }
    if (a.type !== "url" && getEl("river-ask")) { closeQuestion(); markTourSeen(); } // the answer is on the map behind the opening question
    if (a.type === "taxon") {
      const entry = state.taxonEntries.find((e: any) => e.label === a.label);
      if (entry) applySelection(entry);
    } else if (a.type === "url") {
      const url = safeUrl(String(a.url), window.location.origin);
      if (url) window.location.assign(url);
    } else if (a.type === "map") {
      goToMap(String(a.id));
    } else if (a.type === "country") {
      openCountryReport(String(a.code));
    } else if (a.type === "basin") { // 2026-12-24
      void openRiverFromLink(String(a.id), String(a.name)); // and the map moves there: a river on another continent was only outlined
    } else if (a.type === "huc" && a.hit) { // 2026-12-21: the left panel's watershed search, with this one chosen
      const go: any = getEl("btn-go-search");
      if (go && go.offsetParent) go.click();
      else revealPanel("left");
      const field: any = getEl("huc-search");
      if (field) field.value = String(a.hit.name || a.hit.code);
      openFolds(field);
      void selectHuc(a.hit as HucHit).then(() => { // 2026-12-23: the list is in the left panel, away from the search box: point at it
        const pick: any = getEl("huc-search-results")?.querySelector(".huc-pick");
        if (!pick) return;
        pick.scrollIntoView({ block: "center", behavior: "smooth" });
        pick.classList.add("just-opened");
        mapNote(`${a.hit.name || a.hit.code}: its river basins are listed in the left panel.`, 7000);
      });
    } else if (a.type === "locality") {
      const go: any = getEl("btn-go-search");
      if (go && go.offsetParent) go.click(); // phones: open the panel at Search
      const field: any = getEl("loc-search");
      if (field) {
        field.value = String(a.q);
        field.dispatchEvent(new Event("input"));
        openFolds(field);
        getEl("loc-search-row")?.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    }
  };
  let enterFor = ""; // Enter pressed before every map had answered
  let typedLine = "";
  /** Looks the line up as a group in a place, then draws the list again with what was found. */
  const lookUp = (q: string, mine: number): void => {
    if (filtered.q === q && looking !== q) return;
    if (!mayBeFiltered(q, (cc: string) => countryName(cc, navigator.language || "en"))) { looking = ""; return; }
    looking = q;
    setTimeout(() => {
      if (mine !== seq) return; // typed on
      void filteredSources().then((src) => findFiltered(q, src)).catch(() => null).then((found) => {
        if (mine !== seq) return;
        looking = "";
        filtered = { q, found };
        active = -1;
        compute(q, otherIndexes);
        render(q, false);
        if (enterFor === q && items.length && !items[0].guess) choose(0);
        enterFor = "";
      });
    }, 180);
  };
  const typed = afterDrawing();
  const onType = () => {
    const q = String(input.value || "");
    const mine = ++seq;
    active = -1;
    clearTimeout(timer);
    if (q.trim().length === 2 && state.datasets.length > 1) void loadOtherIndexes(); // a head start
    if (!mapsKnown && q.trim()) { // typed before the site knows its maps: ask again when it does
      box.innerHTML = `<p class="gs-note" role="status">Loading the maps…</p>`;
      box.classList.remove("hidden");
      timer = setTimeout(() => { if (mine === seq) input.dispatchEvent(new Event("input")); }, 250);
      return;
    }
    const wantOthers = q.trim().length >= 3 && state.datasets.length > 1;
    if (enterFor !== q) enterFor = "";
    lookUp(q, mine);
    compute(q, otherIndexes);
    render(q, wantOthers && !otherIndexes);
    if (q.trim().length >= 2 && onOpeningView() && !allPlaces) void loadAllPlaces().then(() => { if (mine === seq) { compute(q, otherIndexes); render(q, wantOthers && !otherIndexes); } }, () => undefined);
    if (q.trim().length >= 2 && (!basinNames?.small || !wholeRivers)) void Promise.all([loadSearchNames(), loadWholeRivers()]).then(() => { if (mine === seq) { compute(q, otherIndexes); render(q, wantOthers && !otherIndexes); } });
    if (!hucUnits && wantsWatersheds(q, reachesUS())) {
      void loadHucNames(state.levels.find((l) => l.primary)?.key ?? "06").then(() => hucFile("units.json")).then((u: any) => {
        if (!u) return;
        hucUnits = u;
        if (mine !== seq) return;
        compute(q, otherIndexes);
        render(q, q.trim().length >= 3 && state.datasets.length > 1 && !otherIndexes);
      });
    }
    if (wantOthers && !otherIndexes) {
      timer = setTimeout(() => {
        void Promise.all([loadOtherIndexes(), loadSearchNames(), loadWholeRivers(), genusNames()]).then(([groups, , , every]) => { genera = every; // the rivers too: an Enter waits for the best of all
          if (mine !== seq) return;
          compute(q, groups);
          render(q, false);
          if (looking === q) return; // lookUp has the last word
          if (enterFor === q && items.length && !items[0].guess) choose(0);
          enterFor = "";
        });
      }, 200);
    }
  };
  input.addEventListener("input", () => {
    seq++; // answers to the line before this one come too late
    if (String(input.value) !== typedLine) { typedLine = String(input.value); picked = ""; }
    typed.ask(onType);
  });
  input.addEventListener("keydown", (ev: any) => {
    if (/^(Enter|Arrow(Up|Down))$/.test(String(ev.key))) typed.now(); // pressed before the last letter was looked up
    const n = items.length;
    if (ev.key === "ArrowDown" && n) { active = (active + 1) % n; picked = `${items[active].group} ${items[active].label}`; render(String(input.value), false); ev.preventDefault(); }
    else if (ev.key === "ArrowUp" && n) { active = (active - 1 + n) % n; picked = `${items[active].group} ${items[active].label}`; render(String(input.value), false); ev.preventDefault(); }
    else if (ev.key === "Enter" && active >= 0) { choose(active); ev.preventDefault(); }
    else if (ev.key === "Enter" && (!otherIndexes || looking === String(input.value || ""))) {
      enterFor = String(input.value || "");
      const wait = box.querySelector(".gs-note"); // 2026-12-28: Enter seemed to do nothing
      if (wait) wait.textContent = "Opening the best match as soon as every map has answered…";
      ev.preventDefault();
    }
    else if (ev.key === "Escape") { close(); setPhone(false); input.blur(); }
  });
  input.addEventListener("focus", () => { if (String(input.value || "").trim()) input.dispatchEvent(new Event("input")); });
  input.addEventListener("blur", () => setTimeout(close, 150));
  btn?.addEventListener("click", () => setPhone(!document.body.classList.contains("gsearch-open")));
  input.dataset.ready = "1";
  if (String(input.value || "").trim()) { // typed before this code was here (front.ts kept an Enter)
    input.dispatchEvent(new Event("input"));
    if (input.dataset.enter === input.value) enterFor = String(input.value);
  }
  // "/" anywhere outside a text field jumps to the search box; 2026-12-21: so does ⌘K / Ctrl+K, from anywhere
  document.addEventListener("keydown", (ev: any) => {
    if (document.body.classList.contains("embed")) return;
    const cmdK = String(ev.key || "").toLowerCase() === "k" && (ev.metaKey || ev.ctrlKey) && !ev.altKey && !ev.shiftKey;
    if (!cmdK) {
      if (ev.key !== "/" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const t: any = ev.target;
      if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(String(t.tagName || "")))) return;
    }
    ev.preventDefault();
    if (btn && (btn as any).offsetParent) setPhone(true);
    else { input.focus(); input.select(); }
  });
}

function setupPhoneLayout(): void {
  if (embedMode) return;
  const btn = getEl("header-menu-btn");
  const menu = getEl("header-menu");
  const setMenu = (open: boolean) => {
    document.body.classList.toggle("header-menu-open", open);
    btn?.setAttribute("aria-expanded", String(open));
  };
  btn?.addEventListener("click", (e: Event) => { e.stopPropagation(); setMenu(!document.body.classList.contains("header-menu-open")); });
  document.addEventListener("click", (e: any) => {
    if (document.body.classList.contains("header-menu-open") && menu && !menu.contains(e.target)) setMenu(false);
  });
  document.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); });
  // a button or link pressed in the menu does its job and the menu closes (a list such as the dev sign-in stays)
  menu?.addEventListener("click", (e: any) => { if (e.target && e.target.closest && e.target.closest("button, a")) setMenu(false); });
  // the search, layers and filters slide over the map from the left on phones (the panel is below the map otherwise)
  const side = getEl("sidebar");
  const phone = () => window.matchMedia(`(max-width: ${SHEET_MAX_WIDTH}px)`).matches;
  const setSide = (open: boolean) => {
    document.body.classList.toggle("side-open", open);
    getEl("btn-go-search")?.setAttribute("aria-expanded", String(open));
    getEl("btn-go-layers")?.setAttribute("aria-expanded", String(open));
  };
  getEl("side-close")?.addEventListener("click", () => setSide(false));
  document.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Escape" && document.body.classList.contains("side-open")) setSide(false); });
  // choosing something to see (a species, a featured view, a story, a place found) closes the panel to show the map
  side?.addEventListener("click", (e: any) => {
    if (!phone() || !e.target || !e.target.closest) return;
    if (e.target.closest(".taxon-results li, .taxon-results button, .featured-link, .story-link, .loc-search-results li, .loc-search-results button, .loc-search-results a")) setTimeout(() => setSide(false), 120);
  });
  const go = (id: string, focus?: string) => {
    const el = getEl(id);
    if (!el) return;
    el.classList.remove("hidden");
    if (phone() && side) {
      setSide(true);
      // just below the panel's own title bar
      requestAnimationFrame(() => { side.scrollTop = Math.max(0, el.offsetTop - side.offsetTop - 84); });
    } else {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (focus) setTimeout(() => (getEl(focus) as HTMLInputElement | null)?.focus({ preventScroll: true }), 300);
  };
  getEl("btn-go-search")?.addEventListener("click", () => go("taxon-search-row", "taxon-search"));
  getEl("btn-go-layers")?.addEventListener("click", () => go("layers-card"));
  const back = getEl("back-to-map");
  const viewport = document.querySelector(".map-viewport") as HTMLElement | null;
  back?.addEventListener("click", () => viewport?.scrollIntoView({ behavior: "smooth", block: "start" }));
  if (back && viewport && typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver((entries) => {
      for (const e of entries) back.classList.toggle("hidden", e.intersectionRatio > 0.25);
    }, { threshold: [0, 0.25, 0.5] }).observe(viewport);
  }
}

/** 2026-12-14: scroll the panel holding ``el`` so it shows, without scrolling the page around it. scrollIntoView
 * also scrolls every page above an embed's frame, which pulled the Stories page back up to a playing story. */
function scrollWithin(el: HTMLElement, above = 0): void {
  let box: HTMLElement | null = el.parentElement;
  while (box && box !== document.body) {
    const oy = getComputedStyle(box).overflowY;
    if ((oy === "auto" || oy === "scroll") && box.scrollHeight > box.clientHeight) break;
    box = box.parentElement;
  }
  if (!box || box === document.body) return;
  above += box.querySelector(":scope > .report-jump")?.getBoundingClientRect().height ?? 0; // the row of links stays over the top
  const top = box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - above;
  box.scrollTo({ top, behavior: "smooth" });
}

const demoSleep = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));

function demoIdle(map: any, ms = 8000): Promise<void> {
  return new Promise<void>((res) => {
    let done = false;
    const fin = () => { if (!done) { done = true; res(); } };
    map.once("idle", fin);
    setTimeout(fin, ms);
  });
}

/** 2026-12-14: the genus with most records among the dots in view, skipping genera introduced at this place. */
function tourGenusInView(map: any, keep: (row: any) => boolean): string {
  const ids = state.mapLayerIds;
  const lay = [...ids.speciesBins, ...ids.occurrences].filter((id) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
  const count = new Map<string, number>();
  for (const f of lay.length ? map.queryRenderedFeatures({ layers: lay }) : []) {
    const r: any = state.rowByKey.get(String(f.properties.speciesKey || ""));
    if (!r || !keep(r)) continue;
    const g = r.genus || String(r.name || "").split(" ")[0];
    if (g) count.set(g, (count.get(g) || 0) + Number(f.properties.count || 1));
  }
  const c = map.getCenter();
  return pickTourGenus(count, c.lng, c.lat);
}

async function startDemo(spec: { taxon: { kind: string; label: string } | null }, fromButton = false): Promise<void> {
  const map = state.mapInstance;
  if (!map || !state.usingMapLibre) {
    // 2026-12-14: say why instead of doing nothing
    if (fromButton) demoCaption("The tour needs the interactive map, which could not start in this browser. Open the full map to explore.", 1, 1, true);
    return;
  }
  if (!fromButton) await demoIdle(map, 10000);
  // 2026-12-14: the address the page opened with (the map rewrites its own address as it moves)
  const q0 = (() => { try { return new URL(demoStartHref).search; } catch (_err) { return location.search; } })();
  const storyMode = !fromButton && demoIsStory(q0);
  const storyId = new URLSearchParams(q0).get("story") || "";
  const script = storyMode ? storyScript(storyId) : [];
  const route = script.length ? storyRoute(storyId) : null; // 2026-12-14: expedition stories
  // the species list arrives after the map: wait a little for it when the release has one
  for (let i = 0; i < 20 && !state.speciesRows.length && (state.manifest?.layers as any)?.species_index; i++) await demoSleep(250);
  // 2026-12-14: a link with rk= works out its downstream trace after the map loads: wait for it, or the tour describes
  // the colouring underneath
  for (let i = 0; i < 40 && /[?&]rk=/.test(q0) && state.trace.kind !== "risk"; i++) await demoSleep(250);
  const run = ++demoRun;
  demoPaused = false;
  demoBackRequested = false;
  const alive = () => run === demoRun;
  // 2026-12-13: a tour of the map as it is: its view, colouring and group stay, and it comes back at the end
  const c0 = map.getCenter();
  const startView = { center: [c0.lng, c0.lat], zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
  const startMetric = state.selectedMetric;
  const startMonth = state.monthIndex;
  const metricSel = getEl("select-metric") as HTMLSelectElement | null;
  const have = metricSel ? [...metricSel.options].map((o) => o.value) : [];
  const mm = selectedMonthly();
  const riskOn = state.trace.kind === "risk";
  const layerOn = metricById(state.selectedMetric).kind !== "none" || Boolean(mm) || state.spread.on || riskOn;
  // spread over time and the downstream trace colour the basins too (2026-12-13)
  const layerLabel = state.spread.on ? "the year it was first recorded in each basin" : riskOn ? "the river basins downstream of its records"
    : layerOn ? displayMetric().label : "";
  const layerId = state.spread.on ? "spread" : riskOn ? "risk" : mm ? "" : state.selectedMetric;
  const rainfall = have.includes("month_precip") ? "monthly" : have.includes("env_precip_mm") ? "annual" : "none";
  let entry: any = null;
  if (spec.taxon) {
    const want = spec.taxon.label.toLowerCase();
    entry = state.taxonEntries.find((e: any) => e.kind === spec.taxon!.kind && e.label.toLowerCase() === want) || null;
  }
  const taxonFromMap = !entry && Boolean(state.selection);
  if (!entry && state.selection) entry = state.selection; // the map's own group (e.g. several groups from the link)
  if (!entry && !fromButton && state.speciesRows.length) {
    // a demo= link with no group: the genus with most records in view (2026-12-14: not the world's most recorded one,
    // which put tilapias on a Rio Negro biotope map), and never one introduced at this place (taxonFitsPlace)
    const g = tourGenusInView(map, (r: any) => taxonFitsPlace(r, startView.center[0], startView.center[1]))
      || busiestGenus(state.speciesRows.filter((r: any) => taxonFitsPlace(r, startView.center[0], startView.center[1])));
    entry = state.taxonEntries.find((e: any) => e.kind === "genus" && e.label === g) || null;
  }
  // a genus from the key to show alone: the one with most dots in view
  const firstGenus = (() => {
    if (!entry) return "";
    const rows = entry.speciesKeys ? entry.speciesKeys.map((k: any) => state.rowByKey.get(String(k))).filter(Boolean) : [];
    const genera = new Set(rows.map((r: any) => r.genus || String(r.name).split(" ")[0]));
    if (genera.size < 2) return "";
    const ids = state.mapLayerIds;
    const lay = [...ids.speciesBins, ...ids.occurrences].filter((id) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
    const count = new Map<string, number>();
    for (const f of lay.length ? map.queryRenderedFeatures({ layers: lay }) : []) {
      const r: any = state.rowByKey.get(String(f.properties.speciesKey || ""));
      const g = r ? r.genus || String(r.name).split(" ")[0] : "";
      const at = map.getCenter();
      if (g && genera.has(g) && taxonFitsPlace(r, at.lng, at.lat)) count.set(g, (count.get(g) || 0) + Number(f.properties.count || 1));
    }
    const c = map.getCenter();
    return pickTourGenus(count, c.lng, c.lat) || busiestGenus(rows.filter((r: any) => taxonFitsPlace(r, c.lng, c.lat)));
  })();
  // 2026-12-14: the map shows a threatened species: its records lead the tour
  const threatenedInMap = Boolean(entry && entry.speciesKeys && entry.speciesKeys.some((k: any) => {
    const r: any = state.rowByKey.get(String(k));
    return r && ["CR", "EN", "VU"].includes(String(r.iucn || ""));
  }));
  const overlays = state.overlaySel.map((id) => {
    const d = state.datasets.find((x) => x.id === id);
    return d ? shortTitle(d.title) : id;
  });
  const generic = demoSteps({
    mapTitle: state.dataset ? shortTitle(state.dataset.title) : "basinmap.org", caption: embedCaptionText,
    layerLabel, layerId, layerMonthly: Boolean(mm && mm.kind === "monthly" && !state.spread.on && !riskOn), layerSeason: Boolean(mm && mm.kind === "season" && !state.spread.on && !riskOn), monthName: MONTH_NAMES[state.monthIndex] || "",
    rainfall: rainfall as any, taxonLabel: entry ? entry.label : "", taxonKind: entry ? (entry.kind === "group" ? "group" : entry.kind) : "",
    taxonFromMap, firstGenus: state.spread.on || riskOn ? "" : firstGenus, overlays, placeNote: embedTourAt ? embedTourText : "",
    story: storyMode, // 2026-12-14: the Stories page plays the story's own steps
  });
  // 2026-12-14: a story with its own script plays that instead (storydata.ts ScriptStep)
  const steps = script.length
    ? [...script.map((sc) => ({ id: "script" as const, caption: sc.find ? sc.otherwise || "" : sc.say, ms: scriptStepMs(sc.say, sc.ms, sc.play) })),
      { id: "end" as const, ms: 0, caption: script.some((s) => Boolean(s.ui && s.ui.length))
        ? "Your turn: the tool is still open. Try it with your own choices, or close it to explore the map." // 2026-12-15
        : storyItem(storyId)?.turn || "Your turn: zoom, click dots and basins, and try the Layers button." }]
    : generic;
  // the viewer takes over with any click, tap or key (wheel only when it zooms the map)
  const takeOver = (e: any) => {
    // 2026-12-14: the full-screen button does not stop it either (the tour goes on full screen)
    if (!e.isTrusted || (e.target && e.target.closest && e.target.closest("#demo-caption, .bm-fullscreen-btn"))) return;
    if (e.type === "wheel" && !(e.ctrlKey || e.metaKey)) return;
    stopPlayback();
    stopDemo("Demo stopped: the map is yours.");
  };
  const events = ["pointerdown", "keydown", "wheel"];
  events.forEach((t) => window.addEventListener(t, takeOver, { capture: true, passive: true }));
  const layersBtn = getEl("embed-layers-btn");
  const layersPanel = (open: boolean) => {
    if (layersBtn && (layersBtn.getAttribute("aria-expanded") === "true") !== open) layersBtn.click();
  };
  const setMetric = (id: string, month?: number) => {
    if (!metricSel) return;
    if (month !== undefined) state.monthIndex = month;
    demoChanging = true;
    metricSel.value = id;
    metricSel.dispatchEvent(new Event("change"));
    demoChanging = false;
  };
  const play = async (ms: number) => {
    const btn = getEl("month-play");
    demoMonthPlaying = true;
    if (btn && !state.playTimer && !demoPaused) btn.click();
    await tourWait(ms, alive);
    demoMonthPlaying = false;
    stopPlayback();
  };
  let savedHidden: Set<any> | null = null;
  // --- 2026-12-14: story scripts --------------------------------------------------------------------------------
  const recordsZoom = Number((state.manifest?.layers as any)?.occurrence_bins_max_zoom ?? 8) + 1;
  const rowOf = (f: any) => state.rowByKey.get(String((f.properties || {}).speciesKey || (f.properties || {}).taxonKey || "")) as any;
  const showOnly = (names?: string[]) => {
    const want = new Set((names || []).map((n) => n.toLowerCase()));
    const hidden = new Set<any>();
    if (want.size) for (const k of state.keyEntries as any[]) {
      const r: any = state.rowByKey.get(String(k.key));
      const genus = r ? String(r.genus || String(r.name || "").split(" ")[0]) : "";
      const hit = [k.label, r && r.name, genus].some((x) => x && want.has(String(x).toLowerCase()));
      if (!hit) hidden.add(k.key);
    }
    if (hidden.size === state.hiddenSpecies.size && [...hidden].every((k) => state.hiddenSpecies.has(k))) return;
    state.hiddenSpecies = hidden;
    syncMapFiltersAndLayers();
    renderSpeciesKey();
  };
  const flyAndWait = async (center: [number, number], zoom: number) => {
    map.flyTo({ center, zoom, duration: 2000 });
    await demoSleep(2100);
    await demoIdle(map, 4000);
  };
  // the record nearest the centre (among the dots shown), opened; zooms in first so single records draw
  const openRecordNear = async (keep?: (row: any) => boolean): Promise<any> => {
    if (map.getZoom() < recordsZoom + 0.5) await flyAndWait([map.getCenter().lng, map.getCenter().lat], recordsZoom + 0.6);
    const occ = state.mapLayerIds.occurrences.filter((id) => map.getLayer(id));
    const c = map.project(map.getCenter());
    const near = occ.length ? nearestDots(map, map.queryRenderedFeatures([[c.x - 160, c.y - 160], [c.x + 160, c.y + 160]], { layers: occ }), c) : [];
    const pick = near.find((f: any) => !keep || keep(rowOf(f))) || null;
    if (!pick) return null;
    const xy = pick.geometry.coordinates;
    showGbifPoint(xy[0], xy[1]);
    state.lastPointLngLat = xy;
    renderOccurrenceDetails(pick.properties as OccurrenceProperties, false);
    demoReveal("occurrence-details");
    // 2026-12-25: with several species the list above the record grows as its counts arrive and pushed the record away
    for (const ms of [900, 2200]) setTimeout(() => { if (alive()) demoReveal("occurrence-details"); }, ms);
    return rowOf(pick);
  };
  const IUCN: Record<string, string> = { CR: "Critically Endangered", EN: "Endangered", VU: "Vulnerable" };
  const findPlace = async (kind: string): Promise<Record<string, any> | null> => {
    const bb = map.getBounds();
    const inView = (lon: number, lat: number) => lon >= bb.getWest() && lon <= bb.getEast() && lat >= bb.getSouth() && lat <= bb.getNorth();
    if (kind === "threatened") {
      const ids = state.mapLayerIds;
      const lay = [...ids.speciesBins, ...((ids as any).groupBins || []), ...ids.bins, ...ids.occurrences].filter((id) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
      const pts = (lay.length ? map.queryRenderedFeatures({ layers: lay }) : []).filter((f: any) => f.geometry && f.geometry.type === "Point" && IUCN[String((rowOf(f) || {}).iucn || "")]);
      pts.sort((a: any, b: any) => Number(b.properties.count || 1) - Number(a.properties.count || 1));
      if (!pts[0]) return null;
      const xy = pts[0].geometry.coordinates;
      // 2026-12-31: named, not opened: a threatened fish is shown no closer than a river basin (sensitive.ts)
      const row = rowOf(pts[0]);
      await flyAndWait([xy[0], xy[1]], Math.min(Math.max(map.getZoom(), 5), NEAREST.sensitive));
      return { name: row.name, iucn: IUCN[String(row.iucn)] };
    }
    if (kind === "gap") {
      let g: any = null;
      try { g = await ensureGaps(); } catch (_err) { g = null; }
      const net = g && state.networks[g.level] ? state.networks[g.level].net : null;
      if (!g || !net) return null;
      let best: any = null;
      for (const [id, v] of g.gaps) {
        const b = net.byId.get(id);
        if (b && inView(Number(b.lon), Number(b.lat)) && (!best || v.records > best.v.records)) best = { b, v };
      }
      if (!best) return null;
      await flyAndWait([Number(best.b.lon), Number(best.b.lat)], Math.max(map.getZoom(), 7));
      await openBasinAt(Number(best.b.lon), Number(best.b.lat));
      return { here: best.v.here, records: Number(best.v.records).toLocaleString("en-US") };
    }
    if (kind === "historic") {
      const old = new Date().getUTCFullYear() - 25;
      const fills = (state.levelLayers[activeLevelKey()]?.fill || []).filter((id: string) => map.getLayer(id));
      const feats = fills.length ? map.queryRenderedFeatures({ layers: fills }) : [];
      let best: any = null;
      for (const f of feats) {
        const p: any = f.properties || {};
        const n = Number(p.occurrence_count || 0), last = Number(p.max_year || 0);
        if (n > 5 && last > 0 && last <= old && (!best || n > best.n)) best = { f, n, last };
      }
      if (!best) return null;
      let g: any = null;
      try { g = await ensureGaps(); } catch (_err) { g = null; }
      const net = g && state.networks[g.level] ? state.networks[g.level].net : null;
      const b = net ? net.byId.get(String(best.f.properties.hybas_id)) : null;
      const bbx = (() => {
        const xs: number[] = [], ys: number[] = [];
        const walk = (c: any) => { if (typeof c[0] === "number") { xs.push(c[0]); ys.push(c[1]); } else c.forEach(walk); };
        walk(best.f.geometry.coordinates);
        return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      })();
      const at: [number, number] = b ? [Number(b.lon), Number(b.lat)] : [(bbx[0] + bbx[2]) / 2, (bbx[1] + bbx[3]) / 2];
      await flyAndWait(at, Math.max(map.getZoom(), 6.5));
      await openBasinAt(at[0], at[1]);
      return { records: best.n.toLocaleString("en-US"), year: best.last };
    }
    if (kind === "downstream") {
      const t: any = state.trace;
      const net = t && t.kind === "risk" && state.networks[t.level] ? state.networks[t.level].net : null;
      const list: any[] = t && t.risk ? t.risk.atRisk || [] : [];
      let best: any = null;
      for (const r of list) {
        const b = net ? net.byId.get(String(r.id)) : null;
        if (b && (!best || Number(r.steps) > Number(best.r.steps))) best = { r, b };
      }
      if (!best) return null;
      await flyAndWait([Number(best.b.lon), Number(best.b.lat)], Math.max(map.getZoom(), 8));
      await openBasinAt(Number(best.b.lon), Number(best.b.lat));
      return { steps: best.r.steps };
    }
    return null;
  };
  // 2026-12-24: ground steps: the satellite background with no basin colours; pictures: dated satellite pictures of a
  // story's place (storylagoon.ts), each fading in as the one before fades out
  const startBasemap = state.basemap;
  const setGround = (on: boolean) => {
    const want = on ? "satellite" : startBasemap;
    if (storyGround !== on) {
      storyGround = on;
      if (state.spread.on) updateChoropleth();
    }
    if (state.basemap === want) return;
    state.basemap = want;
    const sel: any = getEl("select-basemap");
    if (sel) sel.value = want;
    syncMapFiltersAndLayers();
  };
  const showPicture = (day: string) => {
    storyPictureNote = STORY_PICTURES[day]?.note || "";
    // a straight line between far stops says nothing up close, and would cross the picture
    if (map.getLayer("story-route-line")) map.setLayoutProperty("story-route-line", "visibility", day ? "none" : "visible");
    for (const d of new Set(script.map((s) => s.picture || "").filter(Boolean))) {
      const id = `story-picture-${d}`;
      const pic = STORY_PICTURES[d];
      if (!pic) continue;
      if (!map.getSource(id)) {
        if (!day) continue;
        map.addSource(id, { type: "image", url: new URL(pic.url, location.origin).toString(), coordinates: pic.corners });
        map.addLayer({ id, type: "raster", source: id, paint: { "raster-opacity": 0, "raster-opacity-transition": { duration: 900 }, "raster-fade-duration": 0 } },
          map.getLayer("story-route-line") ? "story-route-line" : undefined); // under the route's stops
      }
      map.setPaintProperty(id, "raster-opacity", d === day ? 1 : 0);
    }
  };
  // 2026-12-25: a story's own outlines over the map (STORY_SHAPES), under the dots; "" takes them away
  const showShape = (name: string) => {
    const own = STORY_SHAPES[name]?.dots ? STORY_SHAPES[name].color || STORY_SHAPE_DOT : "";
    if (own !== storyOwnDots) { storyOwnDots = own; renderMapKey(); }
    for (const n of new Set(script.map((s) => s.shade || "").filter(Boolean))) {
      const id = `story-shape-${n}`;
      const url = STORY_SHAPES[n]?.url;
      if (!url) continue;
      if (!map.getSource(id)) {
        if (n !== name) continue;
        const before = styleLayers(map).find((l: any) => l.type === "circle" || l.type === "symbol")?.id;
        map.addSource(id, { type: "geojson", data: new URL(url, location.origin).toString() });
        const areas = ["==", ["geometry-type"], "Polygon"];
        map.addLayer({ id, type: "fill", source: id, filter: areas, paint: { "fill-color": STORY_SHAPES[n].color || "#b45309", "fill-opacity": 0.4 } }, before);
        map.addLayer({ id: `${id}-line`, type: "line", source: id, filter: areas, paint: { "line-color": STORY_SHAPES[n].color || "#7c2d12", "line-width": 1.4 } }, before);
        // places of the story's own, sized by their records (n): a collector's records alone show only close up
        map.addLayer({ id: `${id}-dots`, type: "circle", source: id, filter: ["==", ["geometry-type"], "Point"], paint: { "circle-color": STORY_SHAPES[n].color || STORY_SHAPE_DOT,
          "circle-opacity": 0.75, "circle-stroke-color": "#ffffff", "circle-stroke-width": 1,
          "circle-radius": ["interpolate", ["linear"], ["sqrt", ["get", "n"]], 1, 4.5, 15, 13] } }, map.getLayer("story-route-line") ? "story-route-line" : undefined);
      }
      for (const l of [id, `${id}-line`, `${id}-dots`]) map.setLayoutProperty(l, "visibility", n === name ? "visible" : "none");
    }
  };
  /** The river system around a place, coloured in, without its panel; kept while the next steps ask for it too. */
  const showSystem = async (on: boolean) => {
    if (!on) { if (state.trace.kind === "system") clearTrace(); return; }
    const c = map.getCenter();
    const level = activeLevelKey();
    if (!networkEntry(level)) return;
    await basinDrawnAt(map, c.lng, c.lat);
    const fill = (state.levelLayers[level]?.fill || []).filter((id: string) => map.getLayer(id));
    const id = fill.length ? map.queryRenderedFeatures(map.project(c), { layers: fill })[0]?.properties?.hybas_id : "";
    if (!id || !alive() || (state.trace.kind === "system" && state.trace.ids.includes(String(id)))) return; // the same river still
    await setTrace("system", level, String(id), "");
    if (state.trace.kind !== "system") return;
    (state.trace as any).color = traceExpression("system", state.trace.ids, null, ""); // one colour: no basin was chosen
    applyTraceLayers();
  };
  // the dots hold every year's records, so they wait out of sight while the years play
  let awayDots: string[] = [];
  const dotsAway = (on: boolean) => {
    if (on) {
      const ids = state.mapLayerIds;
      const shown = [...ids.speciesBins, ...((ids as any).groupBins || []), ...ids.bins, ...ids.occurrences, ...ids.letters] // 2026-12-25: letters too, or they stay behind without their dots
        .filter((id) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
      awayDots = [...new Set([...awayDots, ...shown])];
    }
    for (const id of awayDots) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", on ? "none" : "visible");
    if (!on) awayDots = [];
    if (storyDotsAway !== on) {
      storyDotsAway = on;
      renderMapKey();
      // 2026-12-25: the key counted this view while no dots were drawn: count it again once they are
      if (!on) map.once("idle", () => { mapView.sig = ""; void refreshMapKeyView(); });
    }
  };
  /** First records from one year to another, one year at a time, the year large in the caption; Next ends it. */
  const playSpread = async (from: number, to: number, ms: number) => {
    const words = () => getEl("demo-caption")?.querySelector(".demo-text");
    dotsAway(true);
    for (let y = from; y <= to; y++) {
      setSpreadYear(y);
      words()?.setAttribute("data-year", String(y)); // styles.css shows it before the words
      const skips = demoSkips;
      await tourWait(ms / (to - from + 1), alive);
      if (!alive()) return;
      if (demoSkips !== skips) break;
    }
    words()?.removeAttribute("data-year");
    dotsAway(false);
  };
  const startYears: [number, number] = [state.minYear, state.maxYear];
  const startCollector = state.recordFilters.collector;
  const startLevel = state.levelMode;
  const scriptSetsColour = script.some((s) => s.metric !== undefined || s.month !== undefined || s.ground);
  const scriptSetsFilters = script.some((s) => s.years !== undefined || s.collector !== undefined);
  const runScriptStep = async (k: number, n: number, total: number) => {
    const sc = script[k];
    layersPanel(false);
    if (sc.fold) {
      (document.querySelector('.embed-details-head [data-ed="close"]') as HTMLElement | null)?.click();
      // 2026-12-25: with the details go the ring around the opened record
      map.getSource("gbif-pick")?.setData({ type: "FeatureCollection", features: [] });
    }
    if (state.spread.on && state.spread.until) setSpreadYear(0);
    if (script.some((s) => s.ground)) setGround(Boolean(sc.ground));
    if (script.some((s) => s.picture)) showPicture(sc.picture || "");
    // 2026-12-14: the colouring and the year and collector filters are the story's only where its script sets them;
    // a How do I…? tour changes them with the site's own controls, and the next step must not put them back
    if (scriptSetsColour) {
      const metric = sc.metric || (sc.ground ? "none" : startMetric);
      const month = sc.month ?? startMonth;
      if (state.selectedMetric !== metric || state.monthIndex !== month) setMetric(metric, month);
    }
    // 2026-12-25: level: the size of the basins drawn, for a story about the lines themselves
    if (script.some((s) => s.level)) {
      const level = sc.level || startLevel;
      if (state.levelMode !== level) {
        state.levelMode = level;
        syncMapFiltersAndLayers();
        updateChoropleth();
      }
    }
    showOnly(sc.only);
    // 2026-12-14: expedition steps: the step's years and collector (records only), and its route stops lit
    const years = sc.years || startYears;
    const collector = sc.collector || "";
    if (scriptSetsFilters && (state.minYear !== years[0] || state.maxYear !== years[1] || state.recordFilters.collector !== collector)) {
      state.minYear = years[0];
      state.maxYear = years[1];
      state.recordFilters = { ...state.recordFilters, collector };
      syncMapFiltersAndLayers();
    }
    // after the colouring and the filters, which draw the dots again
    if (script.some((s) => s.bare)) dotsAway(Boolean(sc.bare));
    if (route) drawStoryRoute(map, route, sc.stops);
    showShape(sc.shade || "");
    if (!sc.trace && script.some((s) => s.trace)) await showSystem(false);
    // the step's place: its own, else the last one before it, else where the story opened
    let at: any = null;
    for (let j = k; j >= 0 && !at; j--) at = script[j].at || null;
    const center: [number, number] = at ? [at[0], at[1]] : [startView.center[0], startView.center[1]];
    const zoom = storyZoom(at ? at[2] : startView.zoom, map.getContainer().clientWidth);
    const c = map.getCenter();
    if (Math.abs(c.lng - center[0]) > 1e-4 || Math.abs(c.lat - center[1]) > 1e-4 || Math.abs(map.getZoom() - zoom) > 0.05) await flyAndWait(center, zoom);
    if (!alive()) return;
    if (sc.trace) { await showSystem(true); if (!alive()) return; }
    if (sc.find) {
      const vals = await findPlace(sc.find);
      if (!alive()) return;
      const text = (vals && fillStep(sc.say, vals)) || sc.otherwise || "";
      if (text) demoCaption(text, n, total, false);
    }
    if (sc.open === "record") { await openRecordNear(); detailsFirst("record"); } // its card before the species card
    else if (sc.open === "basin") { const cc = map.getCenter(); await openBasinAt(cc.lng, cc.lat); }
    if (sc.ui && sc.ui.length) {
      const missing = await runTourUi(sc.ui, alive);
      if (missing && alive()) demoCaption(`${sc.say} (${missing})`, n, total, false);
    }
  };
  // 2026-12-14: How do I…? tours use the site's tools: the caption sits above their drawers and dialogs
  document.body.classList.toggle("demo-how", script.some((s) => Boolean(s.ui && s.ui.length)));
  setDemoBar(getEl("demo-caption"));
  try {
    const recordsAt = steps.findIndex((x) => x.id === "records");
    for (let i = 0; i < steps.length; i++) {
      if (!alive()) return;
      if (demoBackRequested) {
        // 2026-12-14: ‹ Back: the step before the one just shown; back before the records, the map returns to its start
        demoBackRequested = false;
        i = Math.max(0, i - 2);
        if (recordsAt >= 0 && i < recordsAt) {
          if (state.selectedMetric !== startMetric || state.monthIndex !== startMonth) setMetric(startMetric, startMonth);
          map.flyTo({ ...startView, duration: 1200 });
        }
      }
      const step = steps[i];
      demoCaption(step.caption, i + 1, steps.length, step.id === "end");
      let waited = false;
      if (step.id === "script") {
        await runScriptStep(i, i + 1, steps.length);
        if (!alive()) return;
        const sp = script[i].spread;
        if (sp && state.spread.on) { await playSpread(sp[0], sp[1], step.ms); if (!alive()) return; waited = true; }
        if (script[i].play) { await play(step.ms); if (!alive()) return; setMonth(script[i].month ?? startMonth); waited = true; }
      } else if (step.id === "layer") {
        // 2026-12-14: first records by year and the downstream trace are not in the Layers list; opening it showed the
        // colouring underneath (temperature) highlighted
        layersPanel(!(state.spread.on || riskOn));
      } else if (step.id === "play") {
        layersPanel(true);
        await play(step.ms);
        if (!alive()) return;
        setMonth(startMonth);
        waited = true;
      } else if (step.id === "rain") {
        setMetric("env_precip_mm");
        layersPanel(true);
      } else if (step.id === "rainmonth") {
        setMetric("month_precip", 0);
        layersPanel(true);
        await tourWait(2500, alive);
        if (!alive()) return;
        await play(step.ms - 2500);
        if (!alive()) return;
        // 2026-12-14: back to the map's own season colouring for the rest of the tour
        const own = monthlyMetricById(startMetric);
        if (own && own.kind === "season") setMetric(startMetric, startMonth);
        waited = true;
      } else if (step.id === "taxon" && entry) {
        layersPanel(false);
        if (state.selection !== entry) applySelection(entry);
      } else if (step.id === "isolate" && firstGenus) {
        savedHidden = new Set(state.hiddenSpecies);
        state.hiddenSpecies = new Set(state.keyEntries.filter((k: any) => {
          const r: any = state.rowByKey.get(String(k.key));
          return r && (r.genus || String(r.name).split(" ")[0]) !== firstGenus;
        }).map((k: any) => k.key));
        syncMapFiltersAndLayers();
        renderSpeciesKey();
        await tourWait(step.ms, alive);
        if (!alive()) return;
        state.hiddenSpecies = savedHidden;
        savedHidden = null;
        syncMapFiltersAndLayers();
        renderSpeciesKey();
        waited = true;
      } else if (step.id === "records") {
        layersPanel(false);
        await demoIdle(map, 4000);
        if (!alive()) return;
        // the busiest dot in view, then zoom in until single records show and open the nearest one
        const ids = state.mapLayerIds;
        const visible = [...ids.speciesBins, ...((ids as any).groupBins || []), ...ids.bins, ...ids.occurrences]
          .filter((id) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
        const feats = visible.length ? map.queryRenderedFeatures({ layers: visible }) : [];
        // 2026-12-14: the dot that fits the map's story (a threatened species under the threatened colouring, a native
        // record elsewhere) in the basin the colouring marks highest, not just the busiest dot in view
        const fillIds = (state.levelLayers[activeLevelKey()]?.fill || []).filter((id: string) => map.getLayer(id));
        const pts = feats.filter((f: any) => f.geometry && f.geometry.type === "Point")
          .sort((a: any, b: any) => Number(b.properties.count || 1) - Number(a.properties.count || 1)).slice(0, 80);
        const dots: TourDot[] = pts.map((f: any) => {
          const p = f.properties || {};
          const row: any = state.rowByKey.get(String(p.speciesKey || p.taxonKey || ""));
          let basinValue = 0;
          if (layerId && fillIds.length) {
            const b = map.queryRenderedFeatures(map.project(f.geometry.coordinates), { layers: fillIds })[0];
            basinValue = Number(b && b.properties ? b.properties[layerId] : 0) || 0;
          }
          const xy = f.geometry.coordinates;
          const away = !taxonFitsPlace(row, Number(xy[0]), Number(xy[1])); // 2026-12-14: a carp in North America, a guppy in Asia
          return { count: Number(p.count || 1), basinValue, fits: dotFitsStory(layerId, row ? row.iucn : "", isIntroducedRecord(p) || away, threatenedInMap) };
        });
        // 2026-12-31: a dot of a threatened or traded species is left out while there are others, and never flown to closely
        await sensitiveReady;
        const keyOf = (f: any) => String((f.properties || {}).speciesKey || (f.properties || {}).taxonKey || "");
        const guarded = (f: any) => nearestZoom(state.sensitive, [keyOf(f)]) < NEAREST.any;
        const order: number[] = pts.map((_f: any, i: number) => i);
        const open = order.filter((i) => layerId === "threatened_count" || !guarded(pts[i]));
        const from = open.length ? open : order;
        const best = pts[from[pickTourDot(from.map((i) => dots[i]))]];
        const recordsZoom = Number((state.manifest?.layers as any)?.occurrence_bins_max_zoom ?? 8) + 1;
        // 2026-12-14: a place named in the link (tb=) wins over the tour's own pick
        const target = embedTourAt ? embedTourAt : best ? best.geometry.coordinates : null;
        const near7 = embedTourAt ? nearestFor(state.selection) < NEAREST.any : Boolean(best && guarded(best));
        if (target) map.flyTo({ center: target, zoom: Math.max(map.getZoom(), near7 ? NEAREST.sensitive : recordsZoom + 0.6), duration: 3000 });
        await demoSleep(3200);
        await demoIdle(map, 5000);
        if (!alive()) return;
        const occ = ids.occurrences.filter((id) => map.getLayer(id));
        const c = map.project(map.getCenter());
        const near0 = occ.length ? nearestDots(map, map.queryRenderedFeatures([[c.x - 120, c.y - 120], [c.x + 120, c.y + 120]], { layers: occ }), c) : [];
        // the nearest record that fits the story, else the nearest
        const fitting = near0.filter((f: any) => {
          const p = f.properties || {};
          const row: any = state.rowByKey.get(String(p.speciesKey || p.taxonKey || ""));
          const xy = f.geometry.coordinates;
          return dotFitsStory(layerId, row ? row.iucn : "", isIntroducedRecord(p) || !taxonFitsPlace(row, Number(xy[0]), Number(xy[1])), threatenedInMap);
        });
        const near = fitting.length ? fitting : near0;
        if (near[0]) {
          const xy = near[0].geometry.coordinates;
          showGbifPoint(xy[0], xy[1]);
          state.lastPointLngLat = xy;
          renderOccurrenceDetails(near[0].properties as OccurrenceProperties, false);
          demoReveal("occurrence-details");
        }
      } else if (step.id === "basin") {
        // 2026-12-14: the basin around here holding most of the map's records, not whatever lies under the centre
        // (a shoreline sliver of a lake basin, say)
        const ctr = map.getCenter();
        const at = embedTourAt ? [embedTourAt[0], embedTourAt[1]] : tourBasinNear(map) || [ctr.lng, ctr.lat];
        if (await openBasinAt(at[0], at[1])) setTimeout(() => demoReveal("basin-scalars"), 400);
      } else if (step.id === "back") {
        // the map as it was: view, colouring and month
        if (state.selectedMetric !== startMetric || state.monthIndex !== startMonth) setMetric(startMetric, startMonth);
        map.flyTo({ ...startView, duration: 2500 });
      }
      if (step.ms && !waited) await tourWait(step.ms, alive);
    }
  } finally {
    demoPaused = false;
    demoMonthPlaying = false;
    storyPictureNote = "";
    dotsAway(false);
    showShape("");
    if (script.length && state.hiddenSpecies.size) { state.hiddenSpecies = new Set(); syncMapFiltersAndLayers(); renderSpeciesKey(); }
    if (script.length && (state.minYear !== startYears[0] || state.maxYear !== startYears[1] || state.recordFilters.collector !== startCollector)) {
      state.minYear = startYears[0];
      state.maxYear = startYears[1];
      state.recordFilters = { ...state.recordFilters, collector: startCollector };
      syncMapFiltersAndLayers();
    }
    if (script.some((s) => s.spread) && state.spread.on && state.spread.until) setSpreadYear(0);
    if (route) drawStoryRoute(map, route, undefined); // the route stays, every stop lit, for the visitor
    events.forEach((t) => window.removeEventListener(t, takeOver, { capture: true } as any));
    if (savedHidden) { state.hiddenSpecies = savedHidden; syncMapFiltersAndLayers(); renderSpeciesKey(); }
  }
}

/** 2026-12-14: a point in the basin near the map centre that holds most of the map's visible records (see pickTourBasin). */
function tourBasinNear(map: any): [number, number] | null {
  const ids = state.mapLayerIds;
  const dotLayers = [...ids.speciesBins, ...((ids as any).groupBins || []), ...ids.bins, ...ids.occurrences]
    .filter((id) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
  const fill = (state.levelLayers[activeLevelKey()]?.fill || []).filter((id: string) => map.getLayer(id));
  if (!dotLayers.length || !fill.length) return null;
  const c = map.project(map.getCenter());
  const box: any = [[c.x - 160, c.y - 160], [c.x + 160, c.y + 160]];
  const tally = new Map<string, { id: string; records: number; areaKm2: number; lakePc: number; at: [number, number] }>();
  for (const f of map.queryRenderedFeatures(box, { layers: dotLayers }).slice(0, 400)) {
    if (!f.geometry || f.geometry.type !== "Point") continue;
    const b = map.queryRenderedFeatures(map.project(f.geometry.coordinates), { layers: fill })[0];
    const id = b && b.properties ? String(b.properties.hybas_id || "") : "";
    if (!id) continue;
    const t = tally.get(id) || { id, records: 0, areaKm2: Number(b.properties.sub_area_km2) || 0, lakePc: Number(b.properties.env_lake_pc) || 0, at: f.geometry.coordinates };
    t.records += Number(f.properties && f.properties.count) || 1;
    tally.set(id, t);
  }
  const pick = pickTourBasin([...tally.values()]);
  return pick ? tally.get(pick)!.at : null;
}

/** The basin drawn at a point opens in the details: the level shown at this zoom first, else any level drawn there. */
async function openBasinAt(lon: number, lat: number): Promise<boolean> {
  const map = state.mapInstance;
  if (!map) return false;
  const at = map.project([lon, lat]);
  const order = [activeLevelKey(), ...Object.keys(state.levelLayers)].filter((k, i, a) => k && a.indexOf(k) === i);
  for (const level of order) {
    const entry = state.levelLayers[level];
    const layers = entry ? entry.fill.filter((id: string) => map.getLayer(id)) : [];
    const hit = layers.length ? map.queryRenderedFeatures(at, { layers })[0] : null;
    if (hit && hit.properties && hit.properties.hybas_id) { await loadAndRenderBasinShard(hit.properties, level); return true; }
  }
  return false;
}

/** 2026-12-31: what of a link could not be shown, above the map until it is closed or something else is chosen. A link to a species
 *  without a map opened the killifish map without a word. */
function linkNote(html: string): void {
  let el = getEl("link-note");
  if (!html) { el?.remove(); return; }
  getEl("tour-offer")?.remove(); // the welcome would lie over it
  if (!el) {
    el = document.createElement("div");
    el.id = "link-note"; el.className = "link-note"; el.setAttribute("role", "status");
    getEl("map-note")?.before(el);
  }
  el.innerHTML = `<div>${html}</div><button type="button" class="btn btn-small" aria-label="Close this note">✕</button>`;
  el.querySelector("button")?.addEventListener("click", () => linkNote(""));
}

/** Says which parts of the address name nothing here, and where they are when another map has them. */
async function tellLink(v: ViewState): Promise<void> {
  if (!state.taxonEntries.length || overlayParent) return; // no names to compare with; a host page speaks for itself (basinmap:ready)
  const opened = new URLSearchParams(PAGE_SEARCH), report = opened.get("report") || "";
  const said: string[] = [], em = (t: string) => `<em>${escapeHtml(t)}</em>`, list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}` : a[0]);
  const live = state.datasets.map((d) => d.id), here = state.dataset ? state.dataset.id : "default";
  const bad = !report || report === "species" ? badSpeciesKeys(opened.get("species")) : [];
  if (bad.length) said.push(`${list(bad.map((b) => `“${escapeHtml(b)}”`))} ${bad.length === 1 ? "is no species ID" : "are no species IDs"} of the Catalogue of Life.`);
  const lost = [v.taxon, ...(v.moreTaxa || [])].filter((t): t is { kind: string; label: string } => Boolean(t && t.label && !selectionOfView({ taxon: t })));
  const gone = String(opened.get("nospecies") || "").replace(/\s+/g, " ").trim().slice(0, 80); // the highlighter's links for a species without a map
  if (gone) lost.push({ kind: "species", label: gone });
  let scope = false;
  if (lost.length) {
    const idx = state.datasets.length > 1 ? await loadSpeciesMaps() : null;
    for (const t of lost) {
      const want = t.label.toLowerCase();
      const key = t.kind === "genus" || t.kind === "family" ? "" : Object.keys(idx?.species || {}).find((k) => String(idx.species[k][0]).toLowerCase() === want) || "";
      const maps = (key ? mapsForSpecies(idx, key, live) : planTaxonLink(`?taxon=${encodeURIComponent(`${t.kind}:${t.label}`)}`, idx, live).maps).filter((m) => m.id !== here);
      const name = t.kind === "family" || t.kind === "common" ? escapeHtml(t.label) : em(t.label);
      if (maps.length) said.push(`${name} is not on this map. It is on: ${maps.slice(0, 3).map((m) => `<a href="?dataset=${encodeURIComponent(m.id)}&amp;taxon=${encodeURIComponent(`${t.kind}:${t.label}`)}">${escapeHtml(m.title)}</a>`).join(", ")}.`);
      else { scope = true; said.push(`${name} is on none of our maps. <a href="https://www.gbif.org/species/search?q=${encodeURIComponent(t.label)}" target="_blank" rel="noopener noreferrer">Look for it on GBIF</a>.`); }
    }
  }
  if (v.species && v.species.length >= 2 && linkElsewhere) {
    const e = linkElsewhere, n = e.maps.reduce((t, m) => t + m.keys.length, 0);
    if (n) said.push(`${n} of the ${e.total} linked species ${n === 1 ? "is" : "are"} on ${e.maps.length === 1 ? "another map" : "other maps"}${e.drawn ? `, ${e.drawn < n ? `${e.drawn} of them ` : ""}drawn here as rings` : ""}: ${e.maps.slice(0, 4).map((m) => `<a href="${escapeHtml(speciesListLink(window.location.pathname, m.id, m.keys))}">${escapeHtml(shortTitle(m.title))}</a>`).join(", ")}.`);
    if (e.none.length) {
      const names = await loadFishNames();
      said.push(`${list(e.none.slice(0, 5).map((k) => (names?.species?.[k] ? em(String(names.species[k][0])) : escapeHtml(k))))}${e.none.length > 5 ? ` and ${e.none.length - 5} more` : ""} ${e.none.length === 1 ? "is" : "are"} on none of our maps.`);
      scope = true;
    }
  }
  if (!said.length) return;
  const nothing = !state.selection && !state.report && (lost.length || bad.length);
  linkNote(`<p>${said.join(" ")}</p>${scope ? `<p class="muted-note">${escapeHtml(SCOPE_TEXT)}</p>` : ""}${nothing && !opened.get("dataset") ? `<p class="muted-note">The map shown is the one the site starts with.</p>` : ""}`);
}

let exploring = false; // while "Explore your area" opens its basin
let mapNoteTimer: any = null;

/** A short message at the top of the map; ``busy`` adds a turning ring. */
function mapNote(text: string, ms = 8000, busy = false): void {
  const el = getEl("map-note");
  if (!el) return;
  if (mapNoteTimer) clearTimeout(mapNoteTimer);
  el.textContent = text;
  el.classList.toggle("busy", busy);
  el.classList.toggle("hidden", !text);
  if (text) mapNoteTimer = setTimeout(() => el.classList.add("hidden"), ms);
}

/** The header's search box, ready to type in (after the click that asked for it has finished). */
function focusSearch(): void {
  setTimeout(() => {
    const q: any = getEl("gsearch-q");
    if (q && !q.getClientRects().length) getEl("gsearch-btn")?.click();
    q?.focus();
  }, 0);
}

/** Until this zoom's basins are drawn at a place (not the background or the dots), or there is none there; 8 s at most. */
async function basinDrawnAt(map: any, lon: number, lat: number): Promise<void> {
  const pause = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));
  const start = performance.now();
  let emptySince = 0;
  await pause(150); // the move first asks for its tiles
  while (performance.now() - start < 8000) {
    const fills = (state.levelLayers[activeLevelKey()]?.fill || []).filter((id: string) => map.getLayer(id));
    // with its tiles in: before that, a coarser one stands in, and its simpler borders could give the basin next door
    if (fills.length && fills.every((id: string) => map.isSourceLoaded(map.getLayer(id).source))) {
      if (map.queryRenderedFeatures(map.project([lon, lat]), { layers: fills }).length) return;
      if (!emptySince) emptySince = performance.now();
      else if (performance.now() - emptySince > 2000) return; // at sea
    } else emptySince = 0;
    await pause(100);
  }
}

/** 2026-12-22: "Explore your area": the river basin the visitor is in. The browser asks first; the position stays in this
 *  page (it picks the basin), and the map's middle, which the address holds, is only near it. */
function exploreArea(tries = 0): void {
  closeWelcome();
  const map = state.mapInstance;
  const geo = navigator.geolocation;
  const cannot = (why: string) => { mapNote(`${why} Or search for your country or a species.`, 12000); focusSearch(); };
  if (geo && !state.viewReady && !tries) { // asked before the map was made
    mapNote("Starting the map…", 60000, true);
    void (async () => { for (let i = 0; i < 300 && !state.viewReady; i++) await new Promise((done) => setTimeout(done, 100)); exploreArea(1); })();
    return;
  }
  if (!map || !state.usingMapLibre || !geo) { cannot("This browser cannot give your location."); return; }
  mapNote("Finding your location…", 60000, true); // the browser may be asking: until it is answered
  const open = async (lon: number, lat: number, note: string) => {
    mapNote("Opening your river basin…", 30000, true);
    map.jumpTo({ center: roughPlace(lon, lat), zoom: 8 });
    await basinDrawnAt(map, lon, lat);
    exploring = true;
    basinAsked = raiseSheet = true;
    try {
      const found = await openBasinAt(lon, lat);
      mapNote(found ? note : "No river basin is drawn here. Click one nearby.", 12000);
    } finally { exploring = false; }
  };
  geo.getCurrentPosition((pos: any) => { void open(Number(pos.coords.longitude), Number(pos.coords.latitude), ""); }, async (err: any) => {
    if (err && err.code === 1) { // the browser may refuse by itself, without asking: say where that is changed
      cannot(`Your location was not shared. To allow it, see your ${window.matchMedia("(pointer: coarse)").matches ? "device's" : "browser's"} location settings.`);
      return;
    } // a no is a no: no guess from the address
    // The browser may ask but fail to answer, often on a Mac: the city of the internet connection will do, and says so
    try {
      const w: any = await fetchJsonWithTimeout("/api/where", 6000);
      if (!Number.isFinite(w.lat) || !Number.isFinite(w.lon)) throw new Error("no place");
      await open(w.lon, w.lat, `${w.city ? `Near ${w.city}` : "Roughly your area"}, going by your internet connection. Not right? Click your own basin.`);
    } catch (_err) { cannot("Your location could not be found."); }
  }, { enableHighAccuracy: false, timeout: 3000, maximumAge: 600000 }); // counted from the visitor's yes
}

async function openPointFromLink(): Promise<void> {
  const pt = pointFromLink(window.location.search);
  const map = state.mapInstance;
  if (!pt || !map) return;
  showGbifPoint(pt.lon, pt.lat);
  await new Promise<void>((res) => { map.once("idle", () => res()); setTimeout(res, 6000); });
  await openBasinAt(pt.lon, pt.lat);
  try {
    const p = new URLSearchParams(window.location.search);
    p.delete("lat"); p.delete("lon"); p.delete("lng");
    const q = p.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${q ? `?${q}` : ""}${window.location.hash}`);
  } catch (_err) { /* keep the address */ }
}

/** 2026-12-13: on a basin with few records, how many basins nearby on the same river have records of this map. */
async function fillRiverRecords(id: string, level: string, main: string, hereRecords: number): Promise<void> {
  const el = getEl("river-records");
  if (!el) return;
  el.innerHTML = "";
  if (hereRecords > FEW_RECORDS) return;
  const sb: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  if (!sb || String(sb.level).padStart(2, "0") !== level || !networkEntry(level)) return;
  try {
    const [doc, net] = await Promise.all([ensureSpeciesBasins(), loadNetwork(level, main)]);
    if (getEl("river-records") !== el || !doc || !net || !net.byId.has(id)) return;
    if (!doc.__byBasin) doc.__byBasin = recordsByBasin(doc.species);
    const near = recordedNearby(traceUp(net, id), downstreamDepth(traceDown(net, id)), doc.__byBasin, id, NEAR_HOPS);
    const text = riverRecordsText(hereRecords, near, NEAR_HOPS);
    el.innerHTML = text ? `<strong>Sampling on this river:</strong> ${escapeHtml(text)}` : "";
    const r: any = state.report;
    if (r && r.kind === "basin" && String(r.props.hybas_id) === id) r.riverRecords = text;
  } catch (_err) {
    el.innerHTML = "";
  }
}

/** 2026-12-13: species recorded up- or downstream of a basin (this map, same river) but not in it; null when
 * the map has no species_basins file or river network at that level. */
async function computeConnected(id: string, level: string, main: string): Promise<NearHit[] | null> {
  const sb: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  if (!sb) return null;
  const sbLevel = String(sb.level).padStart(2, "0");
  if (level !== sbLevel || !networkEntry(sbLevel)) return null;
  const [doc, net] = await Promise.all([ensureSpeciesBasins(), loadNetwork(sbLevel, main)]);
  if (!doc || !net || !net.byId.has(id)) return null;
  const dist = (x: string) => { const b = net.byId.get(x); return b ? Number(b.distMain) : null; };
  return connectedNotHere(traceUp(net, id), downstreamDepth(traceDown(net, id)), doc.species, id, dist);
}

let connectedHits: NearHit[] = [];

/** 2026-12-13: the basin card's "recorded up- or downstream, not yet here" (all maps but the watch list, which has its own). */
async function fillConnected(id: string, level: string, main: string): Promise<void> {
  const el = getEl("upstream-callout");
  if (!el) return;
  connectedHits = [];
  const sb: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  if (!sb || !networkEntry(String(sb.level).padStart(2, "0"))) return;
  const sbLevel = String(sb.level).padStart(2, "0");
  if (level !== sbLevel) {
    el.innerHTML = `<p class="muted-note">Species up- or downstream: open a ${escapeHtml(levelLabel(Number(sbLevel)).toLowerCase())} basin to see them.</p>`;
    return;
  }
  el.innerHTML = `<p class="muted-note">Checking the basins up- and downstream…</p>`;
  let hits: NearHit[] | null = null;
  try { hits = await computeConnected(id, level, main); } catch (_err) { hits = null; }
  if (getEl("upstream-callout") !== el) return; // another basin was opened meanwhile
  if (!hits) { el.innerHTML = ""; return; }
  connectedHits = hits;
  const r: any = state.report;
  if (r && r.kind === "basin" && String(r.props.hybas_id) === id) r.connected = hits;
  const nameOf = (k: string) => (state.rowByKey.get(String(k)) || {}).name || k;
  el.innerHTML = `<h3 style="margin-top:0.75rem;">On the same river</h3>${connectedCalloutHtml(hits, nameOf, escapeHtml)}`;
  el.querySelectorAll("[data-nearsp]").forEach((b: any) => b.addEventListener("click", () => {
    const hit = connectedHits.find((h) => h.key === String(b.dataset.nearsp));
    if (!hit) return;
    state.trace = { kind: "upsp", level: sbLevel, id, main: "", ids: [id, ...hit.ids], depth: null,
      summary: `${nameOf(hit.key)}: recorded ${nearText(hit)}`, near: true,
      color: ["match", ["to-string", ["get", "hybas_id"]], id, "#111827", "#e6550d"] } as any;
    applyTraceLayers();
    const status = getEl("trace-status");
    if (status) status.innerHTML = traceStatusHtml();
    wireTraceStatus();
    zoomToTrace();
  }));
}

// --- 2026-12-13: USGS HUC-8 cross-reference on US basins ---------------------------------------------

const hucCache: Record<string, Promise<any>> = {};
let hucShared: any = null; // releases/datasets.json shared.huc8 ({path, levels}), set once the files are published

/** releases/huc8/<name> once; null when missing (the cross-reference has not been built on this site). */
function hucFile(name: string): Promise<any> {
  if (!hucCache[name]) {
    hucCache[name] = fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, `/releases/huc8/${name}`), 20000)
      .then((d: any) => (d && (d.units || d.basins) ? d : null))
      .catch(() => null);
  }
  return hucCache[name];
}

/** The basin's HUC-8s ([] outside the US or without the files); `bbox` (when known) skips basins elsewhere. */
async function hucFor(hybasId: string, levelKey: string, bbox?: any): Promise<HucEntry[]> {
  if (bbox !== undefined && !mayBeUS(bbox)) return [];
  const lv = String(levelKey || "").padStart(2, "0");
  if (!/^\d{2}$/.test(lv) || !hucShared || !Array.isArray(hucShared.levels) || !hucShared.levels.map(Number).includes(Number(lv))) return [];
  const [cw, units] = await Promise.all([hucFile(`l${lv}.json`), hucFile("units.json")]);
  return cw && units ? hucEntries(cw, units, hybasId) : [];
}

/** Fill a basin's HUC-8 line in element `elId` (stays empty, taking no room, outside the US). */
async function fillHuc(elId: string, hybasId: string, levelKey: string, bbox?: any): Promise<HucEntry[]> {
  const el = getEl(elId);
  if (!el) return [];
  el.innerHTML = "";
  const entries = await hucFor(hybasId, levelKey, bbox);
  const now = getEl(elId);
  if (now === el) el.innerHTML = hucLineHtml(entries, escapeHtml);
  return entries;
}

// --- 2026-12-13 HUC-8 parts 2-4: search, outlines, highlight -------------------------------------------

let hucSelected: HucHit | null = null;
let hucResults: HucHit[] = [];

/** The primary level of the cross-reference: the map's basin level when listed, else the first listed. */
function hucPrimaryLevel(): string {
  const levels: number[] = hucShared && Array.isArray(hucShared.levels) ? hucShared.levels.map(Number) : [];
  const prim = Number(state.levels.find((l) => l.primary)?.key ?? 6);
  const lv = levels.includes(prim) ? prim : levels[0];
  return lv ? String(lv).padStart(2, "0") : "";
}

function hucTilesPath(): string {
  const t = hucShared && typeof hucShared.tiles === "string" ? hucShared.tiles : "";
  return /^\/releases\/huc8\/[a-z0-9_.-]+\.pmtiles$/.test(t) ? t : "";
}

/** Outline, label and highlight layers (added once, under the record dots); visibility from the toggle. */
function ensureHucLayers(): boolean {
  const map = state.mapInstance;
  const path = hucTilesPath();
  if (!state.usingMapLibre || !map || !path) return false;
  if (!map.getSource("huc8")) {
    map.addSource("huc8", { type: "vector", url: `pmtiles://${resolveDataUrl(state.publicDataUrl, path)}`, attribution: "USGS WBD (HUC-8)" });
  }
  const before = styleLayers(map).find((l: any) => l.type === "circle" || l.type === "symbol")?.id;
  if (!map.getLayer("huc8-line")) {
    map.addLayer({ id: "huc8-line", type: "line", source: "huc8", "source-layer": "huc8", minzoom: 4,
      paint: { "line-color": "#6d28d9", "line-opacity": 0.55, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.4, 10, 1.2], "line-dasharray": [3, 2] } }, before);
  }
  if (!map.getLayer("huc8-sel")) {
    map.addLayer({ id: "huc8-sel", type: "line", source: "huc8", "source-layer": "huc8", filter: ["==", ["get", "huc8"], ""],
      paint: { "line-color": "#6d28d9", "line-width": 2.6, "line-opacity": 0.95 } }, before);
  }
  if (!map.getLayer("huc8-label")) {
    map.addLayer({ id: "huc8-label", type: "symbol", source: "huc8", "source-layer": "huc8", minzoom: 7,
      layout: { "text-field": ["get", "name"], "text-size": 11, "text-font": LETTER_FONT, "symbol-placement": "point", "text-max-width": 8 },
      paint: { "text-color": "#4c1d95", "text-halo-color": "#ffffff", "text-halo-width": 1.4, "text-opacity": 0.85 } });
  }
  syncHucLayers();
  return true;
}

function syncHucLayers(): void {
  const map = state.mapInstance;
  if (!map || !map.getLayer("huc8-line")) return;
  const on = Boolean((getEl("toggle-huc8") as any)?.checked);
  map.setLayoutProperty("huc8-line", "visibility", on ? "visible" : "none");
  map.setLayoutProperty("huc8-label", "visibility", on ? "visible" : "none");
  map.setFilter("huc8-sel", ["==", ["get", "huc8"], hucSelected ? hucSelected.code : ""]);
}

/** Show the HUC-8 search and toggle once the cross-reference is published on this site. */
function initHucUi(): void {
  const ok = Boolean(hucShared && Array.isArray(hucShared.levels) && hucShared.levels.length);
  getEl("huc-search-row")?.classList.toggle("hidden", !ok);
  getEl("huc8-toggle-row")?.classList.toggle("hidden", !ok || !hucTilesPath());
  if (!ok || (initHucUi as any).bound) return;
  (initHucUi as any).bound = true;
  getEl("toggle-huc8")?.addEventListener("change", () => { if (!ensureHucLayers()) return; syncHucLayers(); });
  const input = getEl("huc-search");
  const box = getEl("huc-search-results");
  if (!input || !box) return;
  let timer: any = null;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => void runHucSearch(String(input.value || "")), 200);
  });
  box.addEventListener("click", (e: any) => {
    const b = e.target && e.target.closest ? e.target.closest("button") : null;
    if (!b) return;
    if (b.hasAttribute("data-huc")) void selectHuc(hucResults[Number(b.getAttribute("data-huc"))]);
    else if (b.hasAttribute("data-huc-basin")) void openHucBasin(String(b.getAttribute("data-huc-basin")));
    else if (b.id === "huc-view-species") void openViewSpecies();
    else if (b.id === "huc-clear") { hucSelected = null; syncHucLayers(); void runHucSearch(String((input as any).value || "")); }
  });
}

// --- 2026-12-15: thermal springs (releases/springs/springs.json; springs.ts) ------------------------------

let springsShared: any = null; // releases/datasets.json shared.springs ({path, levels}), once the file is published
let springsDoc: Promise<SpringsDoc | null> | null = null;

function springsPath(): string {
  const p = springsShared && typeof springsShared.path === "string" ? springsShared.path : "";
  return /^\/releases\/springs\/[a-z0-9_.-]+\.json$/.test(p) ? p : "";
}

/** The springs file once; null when it is not published on this site. */
function loadSprings(): Promise<SpringsDoc | null> {
  const path = springsPath();
  if (!path) return Promise.resolve(null);
  if (!springsDoc) {
    springsDoc = fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, path), 20000)
      .then((d: any) => validSprings(d))
      .catch(() => { springsDoc = null; return null; });
  }
  return springsDoc;
}

/** A diamond as a distance field, so the map can colour and outline it. */
function diamondImage(): { width: number; height: number; data: Uint8ClampedArray } {
  const n = 40, data = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const out = (Math.abs(x - 19.5) + Math.abs(y - 19.5) - 13) / Math.SQRT2; // pixels outside the edge
    data[(y * n + x) * 4 + 3] = Math.round(255 * (0.75 - out / 8));
  }
  return { width: n, height: n, data };
}

/** Points and labels (added once, under the record dots); visibility from the toggle. */
async function ensureSpringLayers(): Promise<boolean> {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return false;
  const doc = await loadSprings();
  if (!doc) return false;
  if (!map.getSource("springs")) {
    map.addSource("springs", { type: "geojson", data: springsGeojson(doc), attribution: SPRINGS_ATTRIBUTION });
  }
  const before = styleLayers(map).find((l: any) => l.type === "circle" || l.type === "symbol")?.id;
  if (!map.getLayer("springs-dot")) {
    if (!map.hasImage("spring")) map.addImage("spring", diamondImage(), { sdf: true, pixelRatio: 2 });
    // 2026-12-24: a diamond, because the records are dots and may have any colour
    map.addLayer({ id: "springs-dot", type: "symbol", source: "springs",
      layout: { "icon-image": "spring", "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-size": ["interpolate", ["linear"], ["zoom"], 3, 0.45, 7, 0.8, 10, 1.1] },
      paint: {
        // 2026-12-16 (owner): cold springs too, so a cool-to-warm scale; no temperature given: grey
        "icon-color": ["case", ["<", ["get", "t"], -100], "#d6d3d1", ["interpolate", ["linear"], ["get", "t"],
          6, "#1e40af", 12, "#60a5fa", 17, "#f1f5f9", 21, "#fde047", 25, "#f97316", 40, "#b91c1c", 70, "#4c0519"]],
        "icon-halo-color": ["match", ["get", "src"], "usgs", "#0f766e", "wqp", "#0f766e", "fl", "#475569", "tx", "#475569", "#7c2d12"], // measured (USGS, other agencies): teal ring; state lists: slate
        "icon-halo-width": ["match", ["get", "src"], "noaa", 1.8, "usgs", 1.8, "wqp", 1.5, 1.2],
      } }, before);
    map.addLayer({ id: "springs-label", type: "symbol", source: "springs", minzoom: 9,
      layout: { "text-field": ["get", "label"], "text-size": 11, "text-font": LETTER_FONT, "text-max-width": 9, "text-padding": 8,
        "text-allow-overlap": false, "symbol-sort-key": ["get", "rank"], // the largest springs are named first
        // whichever side is free; a name with no room waits for a closer zoom instead of lying on a lake's or a neighbour's
        "text-variable-anchor": ["top", "bottom", "left", "right"], "text-radial-offset": 0.9, "text-justify": "auto" },
      paint: { "text-color": "#7c2d12", "text-halo-color": "#ffffff", "text-halo-width": 2,
        "text-opacity": ["case", ["boolean", ["feature-state", "under"], false], 0, 1] } });
    map.on("idle", () => clearSpringLabels(map));
    map.on("click", "springs-dot", (e: any) => {
      if (onHostPoint(map, e)) return; // 2026-12-21: the host's marker takes the click
      const f = e.features && e.features[0];
      const lib = (window as any).maplibregl;
      const row = f && doc.springs[Number(f.properties.i)];
      if (!row || !lib) return;
      new lib.Popup({ maxWidth: "260px" }).setLngLat([row[0], row[1]]).setHTML(springPopupHtml(row, escapeHtml)).addTo(map);
    });
    map.on("mouseenter", "springs-dot", () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", "springs-dot", () => { map.getCanvas().style.cursor = ""; });
  }
  syncSpringLayers();
  return true;
}

const springsUnder = new Set<number>();

/** 2026-12-25: a spring's name that would run under the bar, the buttons or the keys is not written; its diamond stays. */
function clearSpringLabels(map: any): void {
  if (!map.getLayer("springs-label")) return;
  const box = map.getContainer().getBoundingClientRect();
  const over = [...document.querySelectorAll("#hud-legend, #hud-dotkey, .map-tools, .maplibregl-ctrl-top-right > .maplibregl-ctrl, .maplibregl-ctrl-top-left > .maplibregl-ctrl")]
    .map((x) => x.getBoundingClientRect()).filter((r) => r.width && r.height)
    .map((r) => ({ left: r.left - box.left - 60, right: r.right - box.left + 60, top: r.top - box.top - 52, bottom: r.bottom - box.top + 52 })); // half a label's width, three lines of it
  const now = new Set<number>();
  if (map.getZoom() >= 9 && map.getLayoutProperty("springs-label", "visibility") !== "none") {
    for (const f of map.queryRenderedFeatures({ layers: ["springs-label"] })) {
      const p = map.project(f.geometry.coordinates);
      if (over.some((o) => p.x > o.left && p.x < o.right && p.y > o.top && p.y < o.bottom)) now.add(Number(f.id));
    }
  }
  for (const id of springsUnder) if (!now.has(id)) { springsUnder.delete(id); map.setFeatureState({ source: "springs", id }, { under: false }); }
  for (const id of now) if (!springsUnder.has(id)) { springsUnder.add(id); map.setFeatureState({ source: "springs", id }, { under: true }); }
}

function syncSpringLayers(): void {
  const map = state.mapInstance;
  if (!map || !map.getLayer("springs-dot")) return;
  const on = Boolean((getEl("toggle-springs") as any)?.checked);
  map.setLayoutProperty("springs-dot", "visibility", on ? "visible" : "none");
  map.setLayoutProperty("springs-label", "visibility", on ? "visible" : "none");
}

/** Show the toggle once the springs file is published on this site. */
function initSpringsUi(): void {
  const ok = Boolean(springsPath());
  getEl("springs-toggle-row")?.classList.toggle("hidden", !ok);
  if (!ok || (initSpringsUi as any).bound) return;
  (initSpringsUi as any).bound = true;
  getEl("toggle-springs")?.addEventListener("change", () => { void ensureSpringLayers(); renderMapKey(); scheduleUrlSync(); });
}

// --- 2026-12-18 rivers (HydroRIVERS roadmap step 3): RiverATLAS lines, a shared layer like the HUC-8 outlines ---

let riversShared: any = null; // releases/datasets.json shared.rivers ({tiles, layer, source, retrieved}), once published

/** Line layer (added once, under the record dots and springs); visibility from the toggle. */
function ensureRiverLayers(): boolean {
  const map = state.mapInstance;
  const path = riversTilesPath(riversShared);
  if (!state.usingMapLibre || !map || !path) return false;
  if (!map.getSource("rivers")) {
    map.addSource("rivers", { type: "vector", url: `pmtiles://${resolveDataUrl(state.publicDataUrl, path)}`, attribution: RIVERS_ATTRIBUTION });
  }
  if (!map.getLayer("rivers-line")) {
    const before = styleLayers(map).find((l: any) => l.type === "circle" || l.type === "symbol")?.id;
    map.addLayer({ id: "rivers-line", type: "line", source: "rivers", "source-layer": "rivers",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": RIVER_BLUE, "line-opacity": ["interpolate", ["linear"], ["zoom"], 2, 0.55, 8, 0.8], "line-width": RIVER_WIDTH } }, before);
    map.on("click", "rivers-line", (e: any) => {
      if (onHostPoint(map, e)) return; // 2026-12-21: the host's marker takes the click
      const f = e.features && e.features[0];
      const lib = (window as any).maplibregl;
      if (!f || !lib) return;
      new lib.Popup({ maxWidth: "280px" }).setLngLat(e.lngLat).setHTML(riverPopupHtml(f.properties || {}, escapeHtml)).addTo(map);
    });
    map.on("mouseenter", "rivers-line", () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", "rivers-line", () => { map.getCanvas().style.cursor = ""; });
  }
  syncRiverLayers();
  return true;
}

function syncRiverLayers(): void {
  const map = state.mapInstance;
  if (!map || !map.getLayer("rivers-line")) return;
  map.setLayoutProperty("rivers-line", "visibility", (getEl("toggle-rivers") as any)?.checked ? "visible" : "none");
  // 2026-12-18: colour by USGS modelled warmest-month water temperature (US rivers), grey where there is none
  map.setPaintProperty("rivers-line", "line-color", (getEl("toggle-river-temp") as any)?.checked ? RIVER_TEMP_COLOR : RIVER_BLUE);
}

/** Show the toggle once the rivers file is published on this site. */
function initRiversUi(): void {
  const ok = Boolean(riversTilesPath(riversShared));
  getEl("rivers-toggle-row")?.classList.toggle("hidden", !ok);
  // 2026-12-18: the water temperature colouring only when this site's rivers file carries it
  getEl("river-temp-toggle-row")?.classList.toggle("hidden", !(ok && riversShared && riversShared.water_temperature));
  if (!ok || (initRiversUi as any).bound) return;
  (initRiversUi as any).bound = true;
  getEl("toggle-rivers")?.addEventListener("change", () => { if (ensureRiverLayers()) syncRiverLayers(); scheduleUrlSync(); });
  getEl("toggle-river-temp")?.addEventListener("change", () => {
    const t = getEl("toggle-river-temp") as any, r = getEl("toggle-rivers") as any;
    if (t?.checked && r && !r.checked) r.checked = true; // colouring needs the rivers on
    if (ensureRiverLayers()) syncRiverLayers();
  });
}

// --- 2026-12-18 lakes (HydroLAKES roadmap step 2): LakeATLAS outlines, a shared layer like the rivers ---

let lakesShared: any = null; // releases/datasets.json shared.lakes ({tiles, layer, source, retrieved}), once published

/** Fill and outline (added once, under the rivers, records and springs); visibility from the toggle. */
function ensureLakeLayers(): boolean {
  const map = state.mapInstance;
  const path = lakesTilesPath(lakesShared);
  if (!state.usingMapLibre || !map || !path) return false;
  if (!map.getSource("lakes")) {
    map.addSource("lakes", { type: "vector", url: `pmtiles://${resolveDataUrl(state.publicDataUrl, path)}`, attribution: LAKES_ATTRIBUTION });
  }
  if (!map.getLayer("lakes-fill")) {
    const layers = styleLayers(map);
    const before = (map.getLayer("rivers-line") ? "rivers-line" : undefined) || layers.find((l: any) => l.type === "circle" || l.type === "symbol")?.id;
    // reservoirs a little greyer than natural lakes
    map.addLayer({ id: "lakes-fill", type: "fill", source: "lakes", "source-layer": "lakes",
      paint: { "fill-color": ["match", ["get", "Lake_type"], 2, "#93a8c4", "#7cb3e6"], "fill-opacity": 0.35 } }, before);
    map.addLayer({ id: "lakes-line", type: "line", source: "lakes", "source-layer": "lakes",
      paint: { "line-color": "#1e40af", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 0.3, 10, 1], "line-opacity": 0.7 } }, before);
    map.on("click", "lakes-fill", (e: any) => {
      if (onHostPoint(map, e)) return; // 2026-12-21: the host's marker takes the click
      const f = e.features && e.features[0];
      const lib = (window as any).maplibregl;
      if (!f || !lib) return;
      // a click on a spring or a river inside a lake shows that popup only
      if (map.getLayer("springs-dot") && map.queryRenderedFeatures(e.point, { layers: ["springs-dot"] }).length) return;
      if (map.getLayer("rivers-line") && map.queryRenderedFeatures(e.point, { layers: ["rivers-line"] }).length) return;
      const popup = new lib.Popup({ maxWidth: "280px" }).setLngLat(e.lngLat).setHTML(lakePopupHtml(f.properties || {}, escapeHtml)).addTo(map);
      void Promise.all([import("./lakedata.js"), lakePagesLoad ??= fetchJsonWithTimeout("/lake-pages.json", 15000).catch(() => { lakePagesLoad = null; return null; })]).then(([m, doc]) => {
        const lake = m.lakeOfTile(doc, f.properties || {}, [e.lngLat.lng, e.lngLat.lat]); // 2027-01-01
        if (lake && popup.isOpen()) popup.setHTML(lakePopupHtml(f.properties || {}, escapeHtml, lake.name, `<p><a class="btn btn-small btn-primary" href="${m.lakeUrl(lake)}">What lives in ${escapeHtml(lake.name)}</a></p>`));
      });
    });
    map.on("mouseenter", "lakes-fill", () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", "lakes-fill", () => { map.getCanvas().style.cursor = ""; });
  }
  syncLakeLayers();
  return true;
}

let lakePagesLoad: Promise<any> | null = null;
function syncLakeLayers(): void {
  const map = state.mapInstance;
  if (!map || !map.getLayer("lakes-fill")) return;
  const vis = (getEl("toggle-lakes") as any)?.checked ? "visible" : "none";
  map.setLayoutProperty("lakes-fill", "visibility", vis);
  map.setLayoutProperty("lakes-line", "visibility", vis);
}

/** Show the toggle once the lakes file is published on this site. */
function initLakesUi(): void {
  const ok = Boolean(lakesTilesPath(lakesShared));
  getEl("lakes-toggle-row")?.classList.toggle("hidden", !ok);
  if (!ok || (initLakesUi as any).bound) return;
  (initLakesUi as any).bound = true;
  getEl("toggle-lakes")?.addEventListener("change", () => { if (ensureLakeLayers()) syncLakeLayers(); scheduleUrlSync(); });
}

// --- 2027-01-01 (owner): a lake picked out, with the basins its rivers run in from and its water leaves by (lake=bl-0002) ---
let pickedLake: { id: string; name: string; url: string; in: boolean } | null = null;
let lakeColors = { in: "", out: "" };

async function pickLake(id: string): Promise<void> {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return;
  const got = await Promise.all([import("./lakemap.js"), import("./lakedata.js"), lakePagesLoad ??= fetchJsonWithTimeout("/lake-pages.json", 15000).catch(() => { lakePagesLoad = null; return null; }),
    fetchJsonWithTimeout(`/lake-${id}.json`, 20000)]).catch(() => null);
  const lake = got && got[2] && got[2].lakes.find((l: any) => l.id === id);
  if (!got || !lake || map.getSource("lake-flow")) return;
  const [m, d, , doc] = got;
  map.addSource("lake-flow", { type: "geojson", data: m.flowFeatures(doc.flow) });
  map.addSource("lake-picked", { type: "geojson", data: m.lakeArea(doc.outline) });
  const before = ["lakes-fill", "rivers-line"].find((l) => map.getLayer(l)) || styleLayers(map).find((l: any) => l.type === "circle" || l.type === "symbol")?.id;
  for (const l of m.flowLayers()) map.addLayer(l, before);
  map.addLayer({ id: "lake-picked", type: "line", source: "lake-picked", paint: { "line-color": "#0b2538", "line-width": 2 } }, before);
  lakeColors = { in: m.IN_COLOR, out: m.OUT_COLOR };
  pickedLake = { id, name: lake.name, url: d.lakeUrl(lake), in: Boolean(doc.flow?.in) };
  renderMapKey(); renderFilterChips(); scheduleUrlSync();
}

function dropLake(): void {
  const map = state.mapInstance;
  pickedLake = null;
  for (const l of ["lake-flow", "lake-flow-edge", "lake-picked"]) if (map?.getLayer(l)) map.removeLayer(l);
  for (const x of ["lake-flow", "lake-picked"]) if (map?.getSource(x)) map.removeSource(x);
  renderMapKey(); renderFilterChips(); scheduleUrlSync();
}

function lakeKeyHtml(): string {
  if (!pickedLake) return "";
  const line = (c: string, t: string) => `<span class="mk-lake"><i style="--c:${c}"></i>${t}</span>`;
  return `<div class="mk-picked"><strong>${escapeHtml(pickedLake.name)}</strong>${pickedLake.in ? line(lakeColors.in, "Its rivers run into the lake") : ""}${line(lakeColors.out, "The lake’s water leaves here")}
    <button type="button" class="link-btn" data-mk="droplake">Stop highlighting</button></div>`;
}

/** A basin's springs line in element `elId` (empty, taking no room, when it has none). */
async function fillSprings(elId: string, hybasId: string, levelKey: string): Promise<void> {
  const el = getEl(elId);
  if (!el) return;
  el.innerHTML = "";
  const lv = Number(levelKey);
  if (!springsShared || !Array.isArray(springsShared.levels) || !springsShared.levels.map(Number).includes(lv)) return;
  const doc = await loadSprings();
  if (!doc || getEl(elId) !== el) return;
  el.innerHTML = basinSpringsLine(basinSprings(doc, String(lv), hybasId), escapeHtml);
}

/** On a record stated as introduced, or far from its species' others: the nearest listed spring within 5 km. */
async function fillRecordSpring(props: any): Promise<void> {
  const el = getEl("occ-spring");
  const xy: any = state.lastPointLngLat;
  if (!el || !Array.isArray(xy) || !(isIntroducedRecord(props) || props?.far === true || props?.far === 1 || props?.far === "1")) return;
  const doc = await loadSprings();
  if (!doc || getEl("occ-spring") !== el) return;
  el.innerHTML = nearSpringNote(nearestSpring(doc, Number(xy[0]), Number(xy[1])), escapeHtml);
}

async function runHucSearch(query: string): Promise<void> {
  const box = getEl("huc-search-results");
  if (!box) return;
  if (!query.trim()) { box.innerHTML = ""; hucResults = []; return; }
  const units = await hucFile("units.json");
  if (!units) { box.innerHTML = `<p class="muted-note">The watershed list could not be loaded.</p>`; return; }
  hucResults = searchUnits(units, query, 8);
  box.innerHTML = hucResults.length
    ? `<ul class="loc-place-list">${hucResults.map((h, i) => `<li><button type="button" class="loc-place" data-huc="${i}">
        <span class="loc-place-text">${escapeHtml(h.name || h.code)}</span>
        <span class="muted-note">USGS HUC-8 ${escapeHtml(h.code)}${h.states ? ` · ${escapeHtml(h.states)}` : ""}</span></button></li>`).join("")}</ul>`
    : `<p class="muted-note">No US watershed (HUC-8) with that code or name.</p>`;
}

/** Fly to a HUC-8, outline it, and list the river basins it overlaps (counts stay on those basins). */
async function selectHuc(h: HucHit | undefined): Promise<void> {
  const map = state.mapInstance;
  const box = getEl("huc-search-results");
  if (!h || !box) return;
  hucSelected = h;
  ensureHucLayers();
  syncHucLayers();
  if (map && h.bbox.length === 4) map.fitBounds([[h.bbox[0], h.bbox[1]], [h.bbox[2], h.bbox[3]]], { padding: 50, maxZoom: 10 });
  const lv = hucPrimaryLevel();
  const cw = lv ? await hucFile(`l${lv}.json`) : null;
  const basins = cw ? basinsInUnit(cw, h.code) : [];
  const nas = nasLinks(h.states);
  box.innerHTML = `<div class="huc-pick">
      <p><strong>${escapeHtml(h.name || h.code)}</strong> <span class="muted-note">USGS HUC-8 ${escapeHtml(h.code)}${h.states ? ` · ${escapeHtml(h.states)}` : ""}</span></p>
      ${basins.length ? `<p class="muted-note">Overlaps ${basins.length} river basin${basins.length === 1 ? "" : "s"} (${escapeHtml(levelLabel(Number(lv)).toLowerCase())}); species and climate are counted on these:</p>
        <ul class="loc-place-list">${basins.slice(0, 12).map(([hid, pct]) => `<li><button type="button" class="loc-place" data-huc-basin="${escapeHtml(hid)}">
          <span class="loc-place-text">${escapeHtml(hucBasinName(hid))}</span><span class="muted-note">about ${escapeHtml(pct)}% of that basin lies in this watershed</span></button></li>`).join("")}</ul>
        ${basins.length > 12 ? `<p class="muted-note">…and ${basins.length - 12} more.</p>` : ""}`
        : `<p class="muted-note">No river basin of this map's level is listed for it.</p>`}
      <div class="btn-row"><button type="button" class="btn btn-small btn-primary" id="huc-view-species">Species in view</button>
        <button type="button" class="btn btn-small btn-ghost" id="huc-clear">Back to the list</button></div>
      ${nas.length ? `<p class="muted-note">USGS NAS introduced species by drainage: ${nas.map((n) => `<a href="${escapeHtml(n.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(n.state)}</a>`).join(", ")} (pick ${escapeHtml(h.code)} in the list there).</p>` : ""}
    </div>`;
}

/** A basin's HydroBASINS name when the species-basin list is already loaded (no extra download), else its id. */
function hucBasinName(hid: string): string {
  const info: any = state.spread && state.spread.doc && state.spread.doc.basin_info ? state.spread.doc.basin_info[hid] : null;
  return info && info[0] ? `${info[0]} (${hid})` : `Basin ${hid}`;
}

/** 2026-12-21: a basin's own tile properties (counts, area, its shard file), so a basin opened from a list by its ID gets
 * the same card as a click on the map. Looks among the drawn basins of that level first; else moves the map to the
 * basin's centre (river network file) at a zoom that draws that level and looks there. null when neither finds it. */
async function basinPropsById(hid: string, level: string): Promise<any> {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return null;
  const filter: any = ["==", ["to-string", ["get", "hybas_id"]], String(hid)];
  const find = (at?: any) => {
    const entry = state.levelLayers[level];
    const layers = entry ? entry.fill.filter((id: string) => map.getLayer(id)) : [];
    if (!layers.length) return null;
    const hits = at ? map.queryRenderedFeatures(at, { layers, filter }) : map.queryRenderedFeatures({ layers, filter });
    return hits && hits[0] && hits[0].properties ? hits[0].properties : null;
  };
  const here = find();
  if (here) return here;
  const entry = networkEntry(level);
  const net = entry && entry.path ? await loadNetwork(level, "").catch(() => null) : null;
  const b = net && net.byId ? net.byId.get(String(hid)) : null;
  if (!b || !Number.isFinite(Number(b.lon)) || !Number.isFinite(Number(b.lat))) return null;
  const range = state.levelRanges[level];
  const z = Array.isArray(range) && range[1] > range[0] ? Math.min(Math.max(map.getZoom(), range[0] + 0.2), range[1] - 0.2) : map.getZoom();
  map.jumpTo({ center: [Number(b.lon), Number(b.lat)], zoom: z });
  await new Promise<void>((done) => { map.once("idle", () => done()); setTimeout(done, 4000); });
  return find(map.project([Number(b.lon), Number(b.lat)])) || find() || basinPropsFromTile(hid, level, Number(b.lon), Number(b.lat));
}

/** 2026-12-27: the same, read from the level's tiles, for a level the map is not drawing (another basin size is chosen, the
 *  colouring has none for it, or the basins are switched off). */
async function basinPropsFromTile(hid: string, level: string, lon: number, lat: number): Promise<any> {
  const lvl: any = state.levels.find((l) => l.key === level);
  if (!lvl || !basinTile) return null;
  const [hit] = await assignLevel([[lon, lat]], lvl.pmtiles || [], (part: any) => Math.min(Number(part.max_zoom ?? lvl.maxZoom ?? 10), 12),
    lvl.sourceLayer || "basins", (pi: number, z: number, x: number, y: number) => basinTile(lvl.key, pi, z, x, y), 0, undefined);
  return hit && String(hit.hybas_id) === String(hid) ? hit : null;
}

/** 2026-12-27: a basin asked for by name must be on the map. With one basin size chosen (lvl=06) a basin of another size, the
 *  whole Congo, was not drawn: the choice goes back to automatic, for this visit only. */
function drawBasinLevel(level: string): void {
  if (state.levelMode === "auto" || state.levelMode === level || !state.levels.some((l) => l.key === level)) return;
  state.levelMode = "auto";
  const sel = getEl("select-basin-level");
  if (sel) sel.value = "auto";
  syncMapFiltersAndLayers();
  updateChoropleth();
}

/** Open a basin named only by its ID (lists in reports and panels), with its full card when it can be found. */
let raiseSheet = false; // once for each basin asked for by name: the phone sheet comes up half way, so the species show
let basinAsked = false; // 2026-12-24: a basin was chosen by name: phones show its details too, though no one touched the map

async function openBasinById(hid: string, level: string, name?: string, keepLevel = false): Promise<void> {
  basinAsked = raiseSheet = true;
  if (!keepLevel) drawBasinLevel(level);
  const props = await basinPropsById(hid, level).catch(() => null);
  await loadAndRenderBasinShard((props || { hybas_id: hid, ...(name ? { basin_name: name } : {}) }) as any, level);
}

/** /?river=<HYBAS_ID>, "See it on the map" of the river page: the map moves there and the basin's card opens. */
async function openRiverFromLink(hid: string, name?: string, stay = false): Promise<void> {
  const map = state.mapInstance;
  const level = levelOfBasin(hid);
  if (!map || !state.levelLayers[level]) return;
  if (!stay) drawBasinLevel(level); // before its zooms are read below
  const entry = networkEntry(level);
  const net = entry && entry.path ? await loadNetwork(level, "").catch(() => null) : null;
  const b = net && net.byId ? net.byId.get(String(hid)) : null;
  const range = state.levelRanges[level];
  const wanted = level === "03" ? 4 : 7;
  if (stay) await basinDrawnAt(map, map.getCenter().lng, map.getCenter().lat); // the link says where the map stands
  else if (b && Number.isFinite(Number(b.lon)) && Number.isFinite(Number(b.lat))) {
    // on a phone the card covers the lower half: the basin goes in the upper one
    const up = window.innerWidth <= 700 ? -Math.round(map.getContainer().clientHeight * 0.2) : 0;
    map.easeTo({ duration: 0, offset: [0, up], center: [Number(b.lon), Number(b.lat)], zoom: Array.isArray(range) && range[1] > range[0] ? Math.min(Math.max(wanted, range[0] + 0.2), range[1] - 0.2) : wanted });
    await basinDrawnAt(map, Number(b.lon), Number(b.lat));
  }
  // a small catchment has no list of its own by number: it opens where the map draws it, as on the screen it was linked from
  if (level === "08" && !(await basinPropsById(hid, level).catch(() => null))) return;
  await openBasinById(hid, level, name, stay);
}

async function openHucBasin(hid: string): Promise<void> {
  const lv = hucPrimaryLevel();
  if (!lv) return;
  const info: any = state.spread && state.spread.doc && state.spread.doc.basin_info ? state.spread.doc.basin_info[hid] : null;
  await openBasinById(hid, lv, info && info[0] ? String(info[0]) : undefined); // 2026-12-21: was ID only (0 km², no list)
  if (state.report && state.report.kind === "basin") openReportDrawer();
}

/** 2026-12-13: the basin report's "On the same river: recorded up- or downstream, not yet here" (within NEAR_HOPS). */
function connectedTable(hits: NearHit[] | null | undefined): any[] {
  if (!Array.isArray(hits)) return [];
  const near = hits.filter((h) => h.hops <= NEAR_HOPS);
  const far = hits.length - near.length;
  const shown = near.slice(0, 200);
  return [{ title: `On the same river: recorded up- or downstream, not yet here (${near.length})`,
    columns: ["Species", "Nearest record", "Records", "Basins"], textColumns: 2,
    rows: shown.map((h) => [(state.rowByKey.get(String(h.key)) || {}).name || h.key, nearText(h), h.records.toLocaleString("en-US"), String(h.basins)]),
    links: shown.map((h) => speciesReportUrl(h.key)),
    note: `Within ${NEAR_HOPS} basins along the river (upstream: every basin draining into this one; downstream: the river to its outlet).${far ? ` ${far} more only farther away.` : ""}${near.length > shown.length ? ` The ${near.length - shown.length} farthest within ${NEAR_HOPS} basins are left out here.` : ""} ${CONNECTED_NOTE}` }];
}

// --- 2026-12-13: species in the basins on screen ------------------------------------------------------

/** "Species in view": the basins on screen (those whose centre is in view, and those a grid over the view falls in) ->
 *  species with records there. With every fish together shown, over every map, for up to VIEW_BASINS basins. */
const VIEW_BASINS = 6;

async function openViewSpecies(oneMap = false): Promise<void> {
  const map = state.mapInstance;
  const sb: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  const level = sb ? String(sb.level).padStart(2, "0") : "";
  const every = !oneMap && onOpeningView();
  const r: any = { kind: "view", status: "loading", list: [], basins: 0, level, sort: "records", query: "", every, rows: null };
  state.report = r;
  openReportDrawer();
  if (!map || !sb) { r.status = "unavailable"; renderReport(); return; }
  try {
    const entry = networkEntry(level);
    if (!entry || !entry.path) { r.status = "unavailable"; renderReport(); return; } // bucketed levels: not one file
    const [doc, net] = await Promise.all([ensureSpeciesBasins(), loadNetwork(level, "")]);
    if (state.report !== r) return;
    if (!doc || !net) { r.status = "unavailable"; renderReport(); return; }
    const bb = map.getBounds();
    const view = { west: bb.getWest(), south: bb.getSouth(), east: bb.getEast(), north: bb.getNorth() };
    const pts = function* () { for (const b of net.byId.values()) yield [b.id, Number(b.lon), Number(b.lat)] as [string, number, number]; };
    const ids = basinsInBounds(pts(), view);
    // zoomed in, a view may hold no basin's centre at all; far out the centres are enough
    if (ids.size < 40 && state.levels.find((l) => l.primary)?.key === level) for (const h of await basinsOfPoints(gridOver(view)).catch(() => [])) if (h) ids.add(h.id);
    if (state.report !== r) return;
    r.basins = ids.size;
    if (every && ids.size > VIEW_BASINS) r.status = "many";
    else if (every) {
      const reads = await Promise.all([...ids].map((id) => viewBasinLife(id, level, net.byId.get(id))));
      if (state.report !== r) return;
      const joined = joinBasins(reads.map((x) => x.life.species.filter(livesHere)));
      r.list = joined.list;
      r.rows = joined.rows;
      r.unread = Math.max(0, ...reads.map((x) => x.unread));
      r.status = "ok";
    } else {
      r.list = speciesInBasins(doc.species, ids);
      r.status = "ok";
    }
  } catch (_err) {
    r.status = "error";
  }
  if (state.report === r) renderReport();
}

/** The everyday name of a species row, where the maps have one that ranks first; "" otherwise. */
const everydayName = (row: any): string => (row ? String(row.common || commonNames(row, namesRanked).main || "") : "");

/** A basin's list without the records whose place is only a country (guessedplaces.ts), and a great basin's with the flags its
 *  release lost (recordquality.ts, far-basins.json). */
const farKnown = async (entry: any, map: string, version: string, id: string): Promise<any> =>
  entryWithout(entry && levelOfBasin(id) === "03" ? withFar(entry, map, version, id, await farBasins()) : entry, map, version, id, await guessedPlaces());

/** One basin's species over every map, without opening its card. */
async function viewBasinLife(id: string, level: string, at: any): Promise<LifeRead> {
  const bbox = at ? [at.lon, at.lat, at.lon, at.lat] : [];
  const shard = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, basinShardPath(state.manifest as any, id)), 8000).then((d) => farKnown(shardEntry(d, id), state.dataset ? String(state.dataset.id) : "default", String(state.manifest?.current_version), id)).catch(() => null);
  return readLife({ hybas_id: id }, level, shard || { species: [], countries: {}, bbox });
}

function renderViewSpecies(body: any, title: any, r: any): void {
  if (title) title.textContent = "Species in this view";
  getEl("report-full")?.classList.add("hidden");
  if (r.status === "loading") { body.innerHTML = `<p class="muted-note">Finding the basins in view…</p>`; return; }
  if (r.status === "many") {
    const one = state.dataset ? shortTitle(state.dataset.title).toLowerCase() : "this map";
    body.innerHTML = `<p>${escapeHtml(Number(r.basins).toLocaleString("en-US"))} river basins reach into this view. For the fishes of every map, zoom in until it holds ${VIEW_BASINS} or fewer, then press “Update”.</p>
      <p class="muted-note">Or choose one group under “Map”: one map's list covers any number of basins.</p>
      <div class="btn-row"><button id="vs-refresh" class="btn btn-small btn-primary" type="button">Update for this view</button>
      <button id="vs-one" class="btn btn-small btn-ghost" type="button">List the ${escapeHtml(one)} here</button></div>`;
    getEl("vs-refresh")?.addEventListener("click", () => void openViewSpecies());
    getEl("vs-one")?.addEventListener("click", () => void openViewSpecies(true));
    return;
  }
  if (r.status !== "ok") {
    body.innerHTML = `<p class="muted-note">${r.status === "error" ? "Could not load the basin lists. Try again in a moment." : "This map has no basin positions for this list yet. Open a basin, country or species report instead."}</p>`;
    return;
  }
  const rowOf = (k: string) => r.rows?.get(String(k)) || state.rowByKey.get(String(k)) || null;
  const nameOf = (k: string, row: any) => (r.rows && !state.rowByKey.has(String(k))
    ? `<a href="${escapeHtml(speciesReportUrl(k, row.map))}" title="Species page"><em>${escapeHtml(row.name)}</em></a>` : speciesNameLink(k, row.name || k));
  const commonOf = everydayName;
  const lvlText = levelLabel(Number(r.level)).toLowerCase();
  const q = String(r.query || "").trim().toLowerCase();
  const noLive = livebearersHidden();
  let list = r.list.filter((s: any) => { const row = rowOf(s.key); return !(noLive && isLivebearer(row)) && (!q || String(row?.name || "").toLowerCase().includes(q) || commonOf(row).toLowerCase().includes(q) || String(row?.family || "").toLowerCase().includes(q)); });
  if (r.sort === "name") list = [...list].sort((a: any, b: any) => String(rowOf(a.key)?.name || a.key).localeCompare(String(rowOf(b.key)?.name || b.key)));
  else if (r.sort === "basins") list = [...list].sort((a: any, b: any) => b.basins - a.basins || b.records - a.records);
  const shown = list.slice(0, 500);
  body.innerHTML = `
    <div class="metric-grid">
      <div class="metric-tile"><div class="metric-label">Species</div><div class="metric-value">${escapeHtml(r.list.length.toLocaleString("en-US"))}</div></div>
      <div class="metric-tile"><div class="metric-label">Basins in view</div><div class="metric-value">${escapeHtml(Number(r.basins).toLocaleString("en-US"))}</div></div>
    </div>
    <p class="muted-note">Species with records in the basins (${escapeHtml(lvlText)}) that reach into the view, ${r.every ? "from the GBIF data of every map, without uncertain records and fishes of the sea" : `from the ${escapeHtml(state.dataset ? shortTitle(state.dataset.title).toLowerCase() : "open")} map's GBIF data`}.${r.unread ? ` ${r.unread} maps could not be read.` : ""} Pan or zoom, then press “Species in view” again to update.</p>
    <div class="btn-row">
      <button id="vs-refresh" class="btn btn-small btn-primary" type="button">Update for this view</button>
      ${r.every ? "" : `<button id="vs-show" class="btn btn-small btn-ghost" type="button"${r.list.length ? "" : " disabled"}>Show them on the map</button>`}
      <button id="vs-csv" class="btn btn-small btn-ghost" type="button"${r.list.length ? "" : " disabled"}>Download CSV</button>
    </div>
    ${r.list.length ? `<div class="checklist-controls">
      <input id="vs-query" type="search" placeholder="Filter by any name or family" value="${escapeHtml(r.query || "")}" aria-label="Filter species" />
      <select id="vs-sort" aria-label="Sort species">
        <option value="records"${r.sort === "records" ? " selected" : ""}>Most records</option>
        <option value="basins"${r.sort === "basins" ? " selected" : ""}>Most basins</option>
        <option value="name"${r.sort === "name" ? " selected" : ""}>Name</option></select></div>
    <div class="table-scroll"><table class="species-table"><thead><tr><th>Species</th><th>IUCN</th><th class="num">Basins</th><th class="num">Records</th></tr></thead>
    <tbody>${shown.map((sp: any) => { const row = rowOf(sp.key) || {}; return `<tr><td>${nameOf(sp.key, row)}${commonOf(row) ? `<div>${escapeHtml(commonOf(row))}</div>` : ""}<div class="muted-note">${escapeHtml(kindAndFamily(row.name || "", row.family || ""))}</div></td>
      <td><span class="iucn-badge iucn-${escapeHtml(row.iucn || "NE")}">${escapeHtml(row.iucn || "NE")}</span></td>
      <td class="num">${escapeHtml(sp.basins.toLocaleString("en-US"))}</td><td class="num">${escapeHtml(sp.records.toLocaleString("en-US"))}</td></tr>`; }).join("")}</tbody></table></div>
    ${!list.length ? `<p class="muted-note">No species match “${escapeHtml(r.query)}”.</p>` : ""}
    ${list.length > shown.length ? `<p class="muted-note">First ${shown.length} of ${list.length.toLocaleString("en-US")} shown; the CSV lists all.</p>` : ""}`
    : `<p class="muted-note">No records in the basins in view. ${r.basins ? "" : "Zoom out or pan to the records."}</p>`}`;
  getEl("vs-refresh")?.addEventListener("click", () => void openViewSpecies(!r.every && onOpeningView()));
  getEl("vs-sort")?.addEventListener("change", (e: any) => { r.sort = e.target.value; renderViewSpecies(body, title, r); });
  getEl("vs-query")?.addEventListener("input", (e: any) => {
    r.query = e.target.value;
    const pos = e.target.selectionStart;
    renderViewSpecies(body, title, r);
    const el: any = getEl("vs-query");
    if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_e) { /* search inputs */ } }
  });
  getEl("vs-show")?.addEventListener("click", () => {
    const want = new Set(r.list.map((s: any) => String(s.key)));
    const keys = state.speciesRows.filter((x) => want.has(String(x.key))).map((x) => x.key);
    applySelection({ kind: "group", label: `${keys.length} species in the basins in view`, detail: "", speciesKeys: keys, norm: "" } as any);
  });
  getEl("vs-csv")?.addEventListener("click", () => {
    const head = `Species with records in the ${lvlText} in view (${r.basins} basins); basinmap.org release ${state.manifest?.current_version || ""}; GBIF.org doi:${state.manifest?.provenance?.gbif_doi || ""}`;
    downloadBlob(new Blob([viewSpeciesCsv(r.list, rowOf, head, commonOf)], { type: "text/csv;charset=utf-8" }), exportFileName("species in view", "csv", new Date()));
  });
}

const doiLink = (doi: string) => `<a href="https://doi.org/${escapeHtml(doi)}" target="_blank" rel="noopener noreferrer">doi:${escapeHtml(doi)}</a>`;

/** The sampling-effort line of a basin (card and report). */
function effortHtml(shard: any, totalRecords: any, which = "", oneGroup = false): string {
  const e = samplingEffort(shard, totalRecords);
  const text = effortText(e);
  if (!text) return `<p class="effort-line">${escapeHtml(fewRecordsNote(e.records))}</p>`; // 2026-12-22
  const note = effortNote(e, undefined, oneGroup) || fewRecordsNote(e.records);
  return `<p class="effort-line"><strong>Sampling${escapeHtml(which)}:</strong> ${escapeHtml(text)}${note ? `<br><span class="muted-note">${escapeHtml(note)}</span>` : ""}</p>`;
}

/** 2026-12-20: the open basin's monthly values (its shard's environment), for the card's twelve bars. */
let cardMonthly: any = null;

/** The card's bars for the colouring shown: soil water, temperature or rainfall; the map's month marked on monthly maps. */
function basinSparkHtml(): string {
  const mm = selectedMonthly();
  const month = mm && mm.kind === "monthly" ? state.monthIndex : null;
  return cardMonthly ? sparkbarHtml(cardMonthly, sparkSeriesFor(state.selectedMetric), month) : "";
}

function refreshBasinSpark(): void {
  const el = getEl("basin-spark");
  if (el) el.innerHTML = basinSparkHtml();
}

let cardSpecies: any[] = [];
let cardShard: any = null;
let cardLevel = "";

/** The card's species list; without livebearers while they are hidden on the map. */
function cardSpeciesHtml(): string {
  const gone = livebearersHidden() ? new Set(livebearerSet().keys) : null;
  const list = gone ? cardSpecies.filter((sp: any) => !gone.has(String(sp.taxonKey))) : cardSpecies;
  const wild = wildIn(lifeView.id && lifeView.id === String(state.report?.kind === "basin" ? state.report.props?.hybas_id : "") ? lifeView.life : null);
  const top = list.slice(0, 8)
    .map((sp: any) => `<li>${speciesNameLink(sp.taxonKey, sp.scientificName)} ${watchBadgeHtml(sp.taxonKey, watchListKeys(speciesMapsDoc), escapeHtml)} <span class="iucn-badge iucn-${escapeHtml(sp.iucnRedListCategory || "NE")}">${escapeHtml(sp.iucnRedListCategory || "NE")}</span> ${statusBadgeHtml(sp.est, escapeHtml)} ${griisBadgeFor(sp.taxonKey, cardShard?.countries, wild(sp.taxonKey))} ${sensitiveBadgeHtml(sensitiveInfo(state.sensitive, sp.taxonKey), escapeHtml)} ${onlyHereBadge(sp, cardLevel)} ${farBadgeHtml(sp, escapeHtml)} <span class="muted">${escapeHtml(sp.count)}</span></li>`)
    .join("");
  const more = list.length > 8 ? `<p class="muted-note">…and ${list.length - 8} more in the report.</p>` : "";
  const none = gone && cardSpecies.length ? "No species here other than livebearers." : "No species-level records in this basin.";
  return `${top ? `<ul class="top-species">${top}</ul>${more}` : `<p class="muted-note">${none}</p>`}
    ${livebearerNote("The basin's totals and its report still count them.")}`;
}

/** 2026-12-23: the card's numbers without livebearers, under its summary, while they are hidden on the map. */
function renderCardWithout(): void {
  const el = getEl("card-without");
  if (el) el.textContent = livebearersHidden() ? withoutLivebearersText(cardSpecies, new Set(livebearerSet().keys)) : "";
}

// --- 2026-12-24: everything that lives in the basin, over every map (riverlife.ts, lifeview.ts) ----------------

let speciesLite: Promise<any> | null = null;

/** Everyday names and the national lists of introduced species, for every species on the maps (about 80 KB). */
function loadSpeciesLite(): Promise<any> {
  speciesLite ??= fetchJsonWithTimeout("/species-lite.json", 15000).then((doc: any) => (speciesLiteDoc = doc)).catch(() => { speciesLite = null; return null; });
  return speciesLite;
}

let speciesLiteDoc: any = null;

const nativityLoad = new Map<string, Promise<any>>();
/** What published lists say of native and introduced fishes in one region (nativity.ts; under 150 KB). */
function loadNativity(region: string): Promise<any> {
  if (!/^[1-9]$/.test(region)) return Promise.resolve(null);
  if (!nativityLoad.has(region)) nativityLoad.set(region, publishedLists(region, (url) => fetchJsonWithTimeout(url, 15000), !embedMode).then((doc) => { if (!doc) nativityLoad.delete(region); return doc; })); // embeds go without FishBase's countries
  return nativityLoad.get(region)!;
}

// 2026-12-24: the species a report sets apart as doubtful (placedoubt.ts): out of its counts and list until asked for

/** Draw the open report again, without taking the focus from where it is. */
function redrawReport(): void {
  if (getEl("report-drawer")?.classList.contains("hidden")) return;
  if (document.activeElement?.id === "report-q") rerenderReportKeepingFocus("report-q");
  else renderReport();
}

/** What a report needs before it can tell: drawn once without, and again when the files are in. */
function doubtReady(r: any): any {
  if (speciesLiteDoc) return speciesLiteDoc;
  if (!r.doubtAsked) {
    r.doubtAsked = true;
    void loadSpeciesLite().then((doc) => { if (doc && state.report === r) redrawReport(); });
  }
  return null;
}

/** A country's or state's doubtful species. Publishers' "introduced" is read only when a species is in question. */
function doubtfulAt(r: any, c: any): Map<string, string> {
  const lite = doubtReady(r);
  const country = c.kind === "state" ? c.country : c.code;
  // a stray in any part of the country: which part its records are in, the map's own file tells
  const first = doubtfulInPlace(c.species || [], country, lite);
  const maybe = doubtfulInPlace(c.species || [], country, lite, undefined, (key) => liteOf(lite, key).away.split(" ").map((a: string) => a[0]).filter(Boolean));
  if (!maybe.size) return first;
  if (!state.spread.doc) {
    if (!r.saidAsked) {
      r.saidAsked = true;
      void ensureSpeciesBasins().then((doc) => { if (doc && state.report === r) redrawReport(); }).catch(() => undefined);
    }
    return first;
  }
  const doubt = doubtfulInPlace(c.species || [], country, lite, introducedShare(state.spread.doc, country), regionsHere(state.spread.doc, country), againIn(state.spread.doc, country));
  r.saidIntroduced = new Set([...doubtfulInPlace(c.species || [], country, lite, undefined, regionsHere(state.spread.doc, country)).keys()].filter((k) => !doubt.has(k))); // far from home, but its publisher says why
  return doubt;
}

/** Over several places: a species is set apart only when it is doubtful in every one that has it. */
function doubtfulOver(r: any, codes: string[]): Map<string, string> {
  const out = new Map<string, string>();
  const at = codes.map((code) => ({ code, doubt: doubtfulAt(r, placeEntry(code) || { code, species: [] }) }));
  for (const sp of r.combined.species) {
    const here = at.filter((p) => sp.by[p.code]);
    if (here.length && here.every((p) => p.doubt.has(String(sp.key)))) out.set(String(sp.key), here[0].doubt.get(String(sp.key))!);
  }
  return out;
}

/** A combined report's species with the doubtful places taken out of each: a species that is real in China and a stray
 *  in Brazil is not "in both". `r.apart`: counted after all. */
function combinedKept(r: any): any[] {
  if (r.apart) return r.combined.species;
  const doubt = new Map<string, Map<string, string>>(r.codes.map((code: string) => [code, doubtfulAt(r, placeEntry(code) || { code, species: [] })]));
  return r.combined.species.map((sp: any) => {
    const by = Object.fromEntries(Object.entries(sp.by).filter(([code]) => !doubt.get(code)?.has(String(sp.key))));
    if (Object.keys(by).length === Object.keys(sp.by).length) return sp;
    return { ...sp, by, countries: Object.keys(by).length, count: Object.values(by).reduce((a: number, b: any) => a + Number(b), 0) };
  }).filter((sp: any) => sp.countries > 0);
}

/** A basin report's doubtful species and sea fishes, by the rules of "What lives here" and the river page. Once every map
 *  has been read (r.life), they are the very species those two leave out of their counts. */
function doubtfulOf(r: any, pool: any[]): Map<string, string> {
  if (isStandIn(r.props)) return new Map(); // the rules go by HydroBASINS numbers
  const out = doubtfulInBasin(pool, String(r.props.hybas_id), String(r.props.pfaf_id || ""), r.shard.countries || {}, state.dataset ? String(state.dataset.id) : "default", doubtReady(r));
  for (const s of r.life ? (r.life as LifeRead).life.species : []) {
    if (counts(s)) out.delete(s.key);
    else if (s.why) out.set(s.key, s.why);
  }
  return out;
}

const SAID_BADGE = `<span class="life-badge is-introduced" title="The publishers of these records say the species was introduced here">Introduced</span>`;
const doubtBadge = (why: string | undefined) => (why ? `<span class="life-badge is-doubtful" title="${escapeHtml(why)}">${why.startsWith("Lives in the sea") ? "Sea fish" : "Uncertain record"}</span>` : "");

/** The same for a CSV: what was left out in its first lines, or a column that says which are doubtful. */
const doubtMeta = (doubt: Map<string, string>, shown: boolean) => ({ doubt: shown && doubt.size ? doubt : null, left: shown ? 0 : doubt.size });

/** The printable report's line. */
const apartText = (names: string[], shown: boolean) => (!names.length ? ""
  : `${shown ? "Included, though marked" : "Left out"} as uncertain records or as fishes of the sea (records far from where a species lives may be aquarium or museum specimens, released pets or mistakes; records from a river mouth may be fishes of the coast): ${names.join(", ")}.`);

const apartNote = (n: number, shown: boolean, sea = false) => (n && !shown ? `<div class="metric-note">+${n} uncertain${sea ? " or of the sea" : ""}, left out</div>` : "");

function bindApart(r: any): void {
  getEl("report-apart")?.addEventListener("click", () => {
    r.apart = !r.apart;
    renderReport();
    const box = document.querySelector(".apart-box") as HTMLDetailsElement | null;
    if (box) box.open = true;
    getEl("report-apart")?.focus();
  });
}

const lifeView: { id: string; life: RiverLife | null; filter: LifeFilter; all: boolean; unread: number; page: string;
  sampling: Sampling | null; collectors: CollectorHere[]; whole: RiverLife["species"]; downloads: string[]; level: string; title: string } = // whole: livebearers too while they are hidden
  { sampling: null, collectors: [], whole: [], downloads: [], level: "", title: "", id: "", life: null, filter: { group: "", standing: "", query: "" }, all: false, unread: 0, page: "" };

const LIFE_FEW = 10;

interface LifeRead { life: RiverLife; unread: number; downloads: string[]; sampling: Sampling }

/** A basin's species joined over every map, how many maps could not be read, and the GBIF downloads of those with records. */
async function readLife(props: any, level: string, shard: any): Promise<LifeRead> {
  const own = { id: state.dataset ? state.dataset.id : "default", title: state.dataset ? state.dataset.title : "", entry: shard };
  const [others, lite, native] = await Promise.all([otherShardsFor(props, level), loadSpeciesLite(), loadNativity(String(props.hybas_id)[0])]);
  const lists = [own, ...others.filter((o) => o.entry).map((o) => ({ id: String(o.d.id), title: String(o.d.title), entry: o.entry }))];
  const b = Array.isArray(shard.bbox) ? shard.bbox.map(Number) : [];
  const doi = downloadsOf(await basinMaps, state.datasets);
  if (state.manifest?.provenance?.gbif_doi) doi.set(own.id, state.manifest.provenance.gbif_doi);
  return { life: mergeLife(lists, lite, String(props.hybas_id), (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, native), unread: others.filter((o) => o.status === "unread").length,
    downloads: lists.map((l) => doi.get(l.id) || "").filter(Boolean), sampling: samplingOf(lists) };
}

/** Threatened species of a list, wild here and the rest: the report panel and the full report count them alike. */
const threatOf = (rows: any[], read: LifeRead | null | undefined) => threatSplit(rows.map((sp) => ({ key: String(sp.taxonKey), iucn: String(sp.iucnRedListCategory || "") })), read ? read.life.species : null);

/** How much of the life here the records have likely found, over the species the summary counts. */
const completenessOf = (life: RiverLife): Completeness | null => completeness(shownLife(life).filter(counts).map((s) => s.count));

/** Without livebearers while they are hidden. */
function shownLife(life: RiverLife): RiverLife["species"] {
  if (!livebearersHidden()) return life.species;
  const gone = new Set(livebearerSet().keys);
  return life.species.filter((s) => !gone.has(s.key));
}

/** How well a basin is studied; where that is little or not known, also why it can look empty (2026-12-26). */
const studiedHtml = (c: Completeness | null): string => `${completenessHtml(c, escapeHtml)}${c && c.coverage >= FAIRLY ? "" : emptyNoteHtml()}`;

/** The open basin report's species over every map, read once. */
function reportLife(r: any): Promise<LifeRead | null> {
  r.lifeRead ??= readLife(r.props, r.level, r.shard).then((x) => (r.life = x)).catch(() => null);
  return r.lifeRead;
}

/** The report's line on how completely the basin has been sampled, once every map has been read. */
function fillReportCompleteness(r: any): void {
  const put = () => {
    const box = getEl("report-complete");
    if (box && r.life && state.report === r && r.life.life.species.length) {
      const one = r.scope === "this" && state.datasets.length > 1; // "This map only": what this map lists, without what is set apart
      const doubt = one && !r.apart ? doubtfulOf(r, r.shard.species || []) : new Map();
      const own = one ? (r.shard.species || []).filter((sp: any) => !doubt.has(String(sp.taxonKey))) : [];
      box.innerHTML = studiedHtml(one ? completeness(own.map((sp: any) => Number(sp.count) || 0)) : completenessOf(r.life.life));
    }
  };
  if (r.life) put(); else void reportLife(r).then((x) => { if (x && state.report === r) redrawReport(); }); // its counts may change too
}

/** The basin's species from every map, sorted and counted together, at the top of its card. */
async function fillLife(props: any, level: string, shard: any, ticket: number): Promise<void> {
  const box = getEl("life-card");
  if (!box) return;
  const id = String(props.hybas_id);
  box.innerHTML = `<h3>What lives here</h3><p class="muted-note busy-line">Reading ${state.datasets.length > 1 ? `all ${state.datasets.length} maps` : "the records"} for this basin…</p>`;
  const { life, unread, downloads, sampling } = await readLife(props, level, shard);
  if (ticket !== cardTicket || getEl("life-card") !== box) return;
  const whole = life.species;
  life.species = shownLife(life);
  const records = getEl("every-records"), years = getEl("every-years");
  if (records) records.textContent = life.records.toLocaleString("en-US");
  if (years) years.textContent = !life.minYear ? "undated" : life.minYear === life.maxYear ? String(life.minYear) : `${life.minYear}–${life.maxYear}`;
  if (lifeView.id !== id) lifeView.filter = { group: "", standing: "", query: "" };
  const community = lifePreset === id;
  if (community) { lifeView.filter = { group: "", standing: "wild", query: "" }; lifeTraitsOpen = true; }
  lifePreset = "";
  const parent = (String(props.shard_path || "").match(/basins_l08\/(\d{10})\.json$/) || [])[1] || "";
  Object.assign(lifeView, { id, life, all: false, unread, whole, downloads, sampling, collectors: [], level, title: String(props.basin_name || `Basin ${id}`),
    page: !isStandIn(props) && basinFile("v", id, parent) ? `/river.html?basin=${id}${parent ? `&in=${parent}` : ""}` : "" });
  renderLife();
  renderCardSpecies(); // its GRIIS badges know now what is wild here
  if (community) scrollWithin(box);
  void fillCollectors(id, life);
  if (embedMode) return; // FishBase is for non-commercial use, and an embed may stand on any page
  fishTraits ??= fetchJsonWithTimeout("/fish-traits.json", 20000).catch(() => { fishTraits = null; return null; });
  const traits = await fishTraits;
  if (!traits || lifeView.life !== life || getEl("life-card") !== box) return;
  addTraits(life.species, traits);
  renderLife();
}

let basinCollectors: Promise<any> | null = null; // 2026-12-26: basin-collectors.json (sampling.ts), read when a basin is first opened
let lifeSamplingOpen = false;

/** The collectors with a page of ours who fished in the open basin, for its sampling history. */
async function fillCollectors(id: string, life: RiverLife): Promise<void> {
  basinCollectors ??= fetchJsonWithTimeout("/basin-collectors.json", 15000).catch(() => { basinCollectors = null; return null; });
  const here = collectorsIn(await basinCollectors, [id]);
  if (!here.length || lifeView.life !== life) return;
  lifeView.collectors = here;
  const box = document.querySelector("#life-card .sam-body");
  if (box && lifeView.sampling) box.innerHTML = samplingHtml(lifeView.sampling, here, new Date().getFullYear(), escapeHtml);
}

let fishTraits: Promise<any> | null = null; // 2026-12-24: fish-traits.json (traits.ts), read when a basin is first opened
let lifeTraitsOpen = false;
let lifePreset = ""; // a basin asked for with its wild species and the size, food and habits filters open

let fishWaterLoad: Promise<any> | null = null;

/** 2026-12-24: the temperature, pH and hardness FishBase reports (fish-water.json, under 100 KB), when a species is first
 *  opened; never in an embed (non-commercial licence). */
async function fishWater(key: any): Promise<FishWater | null> {
  if (embedMode) return null;
  fishWaterLoad ??= fetchJsonWithTimeout("/fish-water.json", 15000).catch(() => { fishWaterLoad = null; return null; });
  return waterOf(await fishWaterLoad, String(key));
}

async function fillWater(row: any, boxId: string): Promise<void> {
  const w = await fishWater(row.key);
  const box = getEl(boxId);
  if (box && box.getAttribute("data-key") === String(row.key)) box.innerHTML = waterHtml(w, escapeHtml);
}

/** 2026-12-24: "What else lives there?": the map goes to a basin and its card opens on the wild species, with the
 *  filters by size, food and habits open. */
async function openCommunity(hid: string): Promise<void> {
  lifePreset = hid;
  if (!getEl("report-drawer")?.classList.contains("hidden")) closeReportDrawer();
  await openRiverFromLink(hid);
}

/** For the species list tool: a basin's species over every map, from its card; another basin is opened first. */
/** The river basin of each point (lon, lat), with its name; null outside every basin of the open map. */
async function basinsOfPoints(points: [number, number][], level = ""): Promise<({ id: string; name: string } | null)[]> {
  const lvl: any = state.levels.find((l) => (level ? l.key === level : l.primary)) || null;
  if (!lvl || !basinTile) return [];
  const [hits] = await Promise.all([assignLevel(points, lvl.pmtiles || [], (part: any) => Math.min(Number(part.max_zoom ?? lvl.maxZoom ?? 10), 12),
    lvl.sourceLayer || "basins", (pi: number, z: number, x: number, y: number) => basinTile(lvl.key, pi, z, x, y), 0, undefined), loadWorldNames()]);
  return hits.map((h: any) => (h ? { id: String(h.hybas_id), name: String((withBasinName(basinNames, h) as any).basin_name || h.hybas_id) } : null));
}

async function basinForList(id: string): Promise<ListBasin | null> {
  if (lifeView.id !== id || !lifeView.life) await openRiverFromLink(id);
  for (let i = 0; i < 160 && !(lifeView.id === id && lifeView.life); i++) await new Promise((res) => setTimeout(res, 250));
  return lifeView.id === id && lifeView.life ? { id, name: lifeView.title, level: lifeView.level, species: lifeView.whole, dois: lifeView.downloads, unread: lifeView.unread } : null;
}

/** The basin with the most records of a species that nobody states as introduced there; else the one with the most. */
function homeBasin(rows: any[]): string {
  const most = [...rows].sort((a, b) => b[2] - a[2]);
  return String((most.find((b) => (Number(b[3]) || 0) * 2 < Number(b[2])) || most[0] || [""])[0]);
}

function renderLife(): void {
  const box = getEl("life-card");
  const { life, filter: f } = lifeView;
  if (!box || !life) return;
  const left = filterLife(life.species, f);
  const shown = lifeView.all ? left : left.slice(0, LIFE_FEW);
  const link = (s: any) => (state.rowByKey.has(s.key) ? speciesNameLink(s.key, s.name)
    : `<a href="${escapeHtml(speciesReportUrl(s.key, s.map))}" title="Species page"><em>${escapeHtml(s.name)}</em></a>`);
  box.innerHTML = `<h3>What lives here</h3>
    <p class="life-summary">${escapeHtml(lifeSummary(life))}</p>
    ${life.species.length ? studiedHtml(completenessOf(life)) : emptyNoteHtml()}
    ${guessedNoteHtml(life.guessed || [], (c) => countryName(c, navigator.language || "en"), (s) => `<a href="${escapeHtml(speciesReportUrl(s.key, s.map))}"><em>${escapeHtml(s.name)}</em></a>`, escapeHtml)}
    ${life.species.length && lifeView.sampling?.records ? `<details class="sampling"${lifeSamplingOpen ? " open" : ""}><summary><strong>Sampling history:</strong> ${escapeHtml(samplingShort(lifeView.sampling))}</summary><div class="sam-body">${samplingHtml(lifeView.sampling, lifeView.collectors, new Date().getFullYear(), escapeHtml)}</div></details>` : ""}
    ${lifeView.page && life.species.length ? `<p class="btn-row"><a class="btn btn-primary btn-small" href="${escapeHtml(lifeView.page)}">This river through time</a></p>` : ""}
    ${life.species.length ? `<div class="life-chips" role="group" aria-label="Native, introduced or uncertain">${standingChipsHtml(life, f, escapeHtml)}</div>
    <div class="life-chips" role="group" aria-label="Groups">${groupChipsHtml(life, f, escapeHtml)}</div>
    ${traitChoicesHtml(life, f, lifeTraitsOpen, escapeHtml)}
    ${left.length ? `<ul class="life-list">${shown.map((s) => speciesRowHtml(s, link, escapeHtml)).join("")}</ul>` : `<p class="muted-note">${escapeHtml(noneLeft(f))}</p>`}
    ${left.length > shown.length ? `<button type="button" class="link-btn" id="life-more">Show all ${left.length.toLocaleString("en-US")}</button>` : ""}
    <p class="muted-note">${escapeHtml(NATIVE_SHORT)}${lifeView.page ? ` <a href="${escapeHtml(lifeView.page)}#native">Read more</a>` : ""}</p>
    <p class="muted-note">Number: GBIF records here, with their first and last year. ${livebearersHidden() ? "Livebearers are hidden. " : ""}${lifeView.unread ? `${lifeView.unread} maps could not be read for this basin.` : ""}</p>` : ""}`;
  box.querySelectorAll("[data-life-group]").forEach((b: any) => b.addEventListener("click", () => { f.group = String(b.dataset.lifeGroup); lifeView.all = false; renderLife(); }));
  box.querySelectorAll("[data-life-standing]").forEach((b: any) => b.addEventListener("click", () => { const v: any = String(b.dataset.lifeStanding); f.standing = f.standing === v ? "" : v; lifeView.all = false; renderLife(); }));
  const setTraits = (traits: any, back: string) => { f.traits = traits; lifeTraitsOpen = true; lifeView.all = false; renderLife(); box.querySelector(back)?.focus({ preventScroll: true }); };
  box.querySelector(".sampling")?.addEventListener("toggle", (e: any) => { if (e.target.classList.contains("sampling")) lifeSamplingOpen = e.target.open; });
  box.querySelector(".life-traits")?.addEventListener("toggle", (e: any) => { lifeTraitsOpen = e.target.open; });
  box.querySelectorAll("[data-life-trait]").forEach((s: any) => s.addEventListener("change", () => setTraits({ ...f.traits, [s.dataset.lifeTrait]: String(s.value) }, `[data-life-trait="${s.dataset.lifeTrait}"]`)));
  box.querySelector("[data-life-trait-clear]")?.addEventListener("click", () => setTraits({}, ".life-traits summary"));
  getEl("life-more")?.addEventListener("click", () => { lifeView.all = true; renderLife(); });
}

function renderCardSpecies(): void {
  const el = getEl("card-species");
  if (el) el.innerHTML = cardSpeciesHtml();
  renderCardWithout();
}

/** 2026-12-24: river names for basins (/basin-names.json); null until loaded, and the codes stay if it cannot be. */
let basinNames: BasinNames | null = null;
const basinNamesReady: Promise<void> = typeof window === "undefined" ? Promise.resolve()
  : fetchJsonWithTimeout("/basin-names.json", 8000).then((doc: any) => { basinNames = parseBasinNames(doc); }).catch(() => undefined);

let worldNames: Promise<void> | null = null;

/** 2026-12-24: names for every other basin (/basin-names-world.json, about 0.3 MB on the wire), loaded once: when a basin
 *  is pointed at, opened or searched for, or a few seconds after the start. */
function loadWorldNames(): Promise<void> {
  worldNames ??= Promise.all([basinNamesReady, fetchJsonWithTimeout("/basin-names-world.json", 20000)]).then(([, doc]) => {
    if (!basinNames) basinNames = parseBasinNames(null);
    addWorldNames(basinNames, doc);
  }).catch(() => { worldNames = null; });
  return worldNames;
}

let smallNames: Promise<void> | null = null;
/** 2027-01-01: those and the smaller rivers inside the basins (about 0.35 MB on the wire): for a search alone. */
function loadSearchNames(): Promise<void> {
  smallNames ??= Promise.all([loadWorldNames(), fetchJsonWithTimeout("/small-rivers.json", 20000)]).then(([, doc]) => { if (basinNames) addSmallRivers(basinNames, doc); }).catch(() => { smallNames = null; });
  return smallNames;
}

const hucNameLoads: Record<string, Promise<void>> = {};

/** 2026-12-24: names for US basins from the HUC-8 cross-reference, one level at a time, when a North American basin
 *  (HYBAS_ID starting 7 or 8) is first pointed at, opened or searched for. */
function loadHucNames(level: string): Promise<void> {
  const lv = String(level || "").padStart(2, "0");
  if (!hucShared || !Array.isArray(hucShared.levels) || !hucShared.levels.map(Number).includes(Number(lv))) return Promise.resolve();
  if (!hucNameLoads[lv]) {
    hucNameLoads[lv] = Promise.all([basinNamesReady, hucFile(`l${lv}.json`), hucFile("units.json")]).then(([, cw, units]) => {
      if (!cw || !units) return;
      if (!basinNames) basinNames = parseBasinNames(null);
      addHucNames(basinNames, lv, Object.keys(cw.basins || {}), (id: string) => hucEntries(cw, units, id));
    });
  }
  return hucNameLoads[lv];
}

const northAmerican = (hybasId: unknown) => /^[78]/.test(String(hybasId ?? ""));

let cardTicket = 0; // 2026-12-23: which basin was opened last: a slower answer for an earlier one must not fill its card

async function loadAndRenderBasinShard(rawProps: BasinScalarProperties, levelKey?: string): Promise<void> {
  const ticket = ++cardTicket;
  const naming = Promise.all([loadWorldNames(), northAmerican(rawProps.hybas_id) ? loadHucNames(levelKey || (state.levels.find((l) => l.primary)?.key ?? "06")) : null]);
  const guessed = await guessedPlaces();
  await Promise.race([naming, new Promise<void>((done) => { setTimeout(done, 1500); })]);
  if (ticket !== cardTicket) return;
  const props = propsWithout(withBasinName(basinNames, rawProps), ...thisRelease(), guessed);
  cardMonthly = null;
  const level = levelKey || (state.levels.find((l) => l.primary)?.key ?? "06");
  renderBasinScalars(props, level);
  const shardEl = getEl("basin-shard-details");
  if (!shardEl || !state.manifest) return;

  // 2026-12-14: a basin without records on a map built on the shared base is described by the base's file
  const base = isBaseBasin(state.manifest, props) ? manifestBase(state.manifest) : null;
  const shardPath = base ? baseShardPath(base, props.shard_path) : basinShardPath(state.manifest, props.hybas_id, props.shard_path);
  const shardUrl = resolveDataUrl(state.publicDataUrl, shardPath);
  if (!shardPath.endsWith(".json")) {
    shardEl.innerHTML = `<p class="muted-note" style="margin-top:0.6rem;">Detailed checklist for this sub-basin is in the regional partition <a href="${escapeHtml(shardUrl)}">${escapeHtml(shardPath.split("/").pop())}</a> (SQLite, table <code>basin_shards</code>).</p>`;
    return;
  }
  shardEl.innerHTML = `<p class="muted-note" style="margin-top:0.6rem;">Loading the species list…</p>`;

  try {
    const doc = await fetchJsonWithTimeout(shardUrl, 8000);
    if (ticket !== cardTicket) return;
    const shard: any = await farKnown(shardEntry(doc, props.hybas_id), state.dataset ? String(state.dataset.id) : "default", String(state.manifest.current_version), String(props.hybas_id));
    if (ticket !== cardTicket) return;
    if (!shard) throw new Error("this basin is not in its shard file");
    guardBack();
    state.report = { kind: "basin", props, level, shard, url: shardUrl, sort: "count", query: "", iucn: "", scope: "all" };
    scheduleUrlSync(); // the address names the open basin
    syncBasinHighlight();
    const heading = getEl("basin-heading"); // 2026-12-22: the countries come with the basin's file, not the map tile
    if (heading) heading.textContent = basinHeading(props.basin_name, recordCountries(shard.countries).map((c) => countryName(c, navigator.language || "en")));
    const contextEl = getEl("basin-context"); // 2026-12-24: a named basin's second line ends with the countries
    const context = String((props as any).basin_context || "");
    const ccs = recordCountries(shard.countries); // no records here: the country its name was found in
    if (!ccs.length && basinNames?.world.get(String(props.hybas_id))?.cc) ccs.push(String(basinNames.world.get(String(props.hybas_id))!.cc));
    if (contextEl) contextEl.textContent = [context, basinPlaces(ccs.map((c) => countryName(c, navigator.language || "en")))].filter(Boolean).join(" · ");
    cardSpecies = shard.species || [];
    cardShard = shard;
    cardLevel = level;
    const introList = introducedSpecies(shard.species || []);
    const intro = embedMode && introList.length // the full site says it above, over every map
      ? `<h3 style="margin-top:0.75rem;">Stated as introduced here</h3>
         <ul class="top-species">${introList.slice(0, 6).map((sp: any) => `<li><em>${escapeHtml(sp.scientificName)}</em> ${statusBadgeHtml(sp.est, escapeHtml)} <span class="muted">${escapeHtml(introducedRecords(sp.est))} of ${escapeHtml(sp.count)} records${sp.firstYear ? ` · since ${escapeHtml(sp.firstYear)}` : ""}</span></li>`).join("")}</ul>
         ${introList.length > 6 ? `<p class="muted-note">…and ${introList.length - 6} more in the report.</p>` : ""}
         <p class="muted-note">${escapeHtml(ESTABLISHMENT_ABOUT)}</p>`
      : "";
    // 2026-12-22: nothing on this map here, or "Explore your area": what the other maps have comes first
    const elsewhereFirst = embedMode && !Number(props.occurrence_count); // the full site: fillLife puts every map first
    const elsewhere = `<div id="basin-elsewhere" class="basin-elsewhere"></div>`;
    cardMonthly = shard.environment ? shard.environment.monthly || null : null; // 2026-12-20
    shardEl.innerHTML = `
      <div style="margin-top:0.75rem;">
        <div class="btn-row">
          <button id="btn-open-report" class="btn btn-primary btn-small" type="button">Open basin report</button>
          <button id="btn-pin-basin" class="btn btn-small btn-ghost" type="button">${state.pinned && state.pinned.id === String(props.hybas_id) ? "Unpin reference" : state.pinned ? `Compare with ${escapeHtml(state.pinned.name)}` : "Compare with another river"}</button>
        </div>
        ${pinnedNoteHtml(String(props.hybas_id))}
        ${elsewhereFirst ? elsewhere : ""}
        <div class="one-map">
        <h3 style="margin-top:0.75rem;">${embedMode ? "Most recorded species" : "Most recorded species on this map"}</h3>
        <div id="card-species">${cardSpeciesHtml()}</div>
        ${onlyHereSummary(shard.species || [], level)}
        ${intro}
        ${Number(props.occurrence_count) ? effortHtml(shard, props.occurrence_count, "", state.datasets.length > 1) : "" /* the summary says it */}
        <p id="river-records" class="effort-line river-records"></p>
        </div>
        <div id="basin-spark">${basinSparkHtml()}</div>
        ${traceButtonsHtml(level)}
        <div id="upstream-callout" class="upstream-callout one-map"></div>
        <div id="basin-vs-species"></div>
        ${elsewhereFirst ? "" : elsewhere}
      </div>`;
    renderCardWithout();
    void fillLife(props, level, shard, ticket); // an embed has a place for it only over all fishes
    getEl("btn-open-report")?.addEventListener("click", () => openBasinReport());
    getEl("btn-pin-basin")?.addEventListener("click", () => {
      if (state.pinned && state.pinned.id !== String(props.hybas_id)) showComparison();
      else if (state.pinned) togglePin();
      else openVersus();
    });
    getEl("btn-unpin-note")?.addEventListener("click", () => togglePin(true));
    wireTraceButtons(level, String(props.hybas_id), String(shard.hydrobasins?.main_bas || ""));
    void basinVsSpeciesHtml(props).then((html) => { const el = getEl("basin-vs-species"); if (el && ticket === cardTicket) el.innerHTML = html; });
    fillElsewhere("basin-elsewhere", props, level, false); // 2026-12-12: the same basin in the other maps
    void fillUpstream(String(props.hybas_id), level, String(shard.hydrobasins?.main_bas || ""));
    if (!isStandIn(props)) void fillHuc("huc8-card", String(props.hybas_id), level, shard.bbox);
    void fillSprings("springs-card", String(props.hybas_id), level); // 2026-12-15
    void fillRiverRecords(String(props.hybas_id), level, String(shard.hydrobasins?.main_bas || ""), samplingEffort(shard, props.occurrence_count).records);
    if (!getEl("report-drawer")?.classList.contains("hidden") && state.report) renderReport();
    toolNext("basins"); // 2026-12-24: the Tools menu waits for a basin
  } catch (err: any) {
    if (ticket !== cardTicket) return;
    shardEl.innerHTML = `<p class="muted-note" style="color:#991b1b;">Unable to load the species list: ${escapeHtml(err?.message || err)}</p>`;
  }
}

// ------------------------------------------------------------------------------------------------
// Stage 10: Basin Report drawer, country browser, choropleth legend, map export
// ------------------------------------------------------------------------------------------------

/** 2026-12-24: the year in one line, above the bars. */
/** `many`: over a species' basins, where north and south can cancel out, so only a clear season is said. */
function seasonsLine(monthly: any, many = false): string {
  const text = seasonsText(monthly).split(" · ").filter((x) => !many || !x.startsWith("About the same")).join(" · ");
  return text ? `<p class="seasons-line">${escapeHtml(text)}</p>` : "";
}

/** 2026-12-25: recorded north and south of the equator: a month is summer in one and winter in the other. */
const bothSides = (row: any): boolean => Array.isArray(row?.bbox) && Number(row.bbox[1]) < -3 && Number(row.bbox[3]) > 3;
const BOTH_SIDES = "Recorded north and south of the equator, where the seasons are opposite: these months mix the two and show no season of their own.";

function seasonSummaryHtml(monthly: any): string {
  const p = monthly && monthly.precip_mm;
  const wetTh = state.seasonThreshold.wet;
  const dryTh = state.seasonThreshold.dry;
  const wet = seasonFromMonths(p, wetTh, "wet");
  const dry = seasonFromMonths(p, dryTh, "dry");
  if (!wet || !dry) return "";
  const fmtS = (r: any) => `${r.longest} month${r.longest === 1 ? "" : "s"} in a row, ${r.total} in total`;
  return `<p class="season-line"><strong>Rainy season</strong> (≥${escapeHtml(wetTh)} mm): ${escapeHtml(fmtS(wet))}.
    <strong>Dry season</strong> (≤${escapeHtml(dryTh)} mm): ${escapeHtml(fmtS(dry))}. Runs wrap from December into January.</p>`;
}

// --- Stage 12e: pin a reference basin, compare, copy a cited summary -------------------------------

function currentSnapshot(): BasinSnapshot | null {
  const r = state.report;
  if (!r || r.kind !== "basin" || !state.manifest) return null;
  return basinSnapshot(state.manifest, r.props, r.shard, r.level);
}

function pinnedNoteHtml(currentId: string): string {
  const p = state.pinned;
  if (!p) return "";
  if (p.id === currentId) return `<p class="muted-note pin-note">This basin is pinned as the reference (purple dashed outline). Select another basin to compare.</p>`;
  return `<p class="muted-note pin-note">Reference: <strong>${escapeHtml(p.name)}</strong>. Open the report to compare.
    <button id="btn-unpin-note" class="linklike" type="button">Unpin</button></p>`;
}

/** The open basin's report at its comparison with the pinned one. */
function showComparison(): void {
  openBasinReport();
  setTimeout(() => {
    const h = Array.from(document.querySelectorAll("#report-body h3")).find((x) => /^Compared with /.test(x.textContent || ""));
    if (h) scrollWithin(h as HTMLElement);
  }, 500);
}

/** 2026-12-24: "Compare with another river": type its name, pick it, and both stand side by side. It took a pin, a click on
 *  the map and a second report, which nobody found. */
function openVersus(): void {
  const dialog: any = getEl("versus-dialog");
  const body = getEl("versus-body");
  const first = currentSnapshot();
  if (!dialog || !body || !first) return;
  const inWords = (cc: string) => countryName(cc, navigator.language || "en");
  const great = first.level === "03";
  const tried = EXAMPLE_RIVERS.filter((r) => r.id !== first.id && r.name !== "Tennessee").slice(0, 6); // that one opens as a reservoir's name
  body.innerHTML = `<p class="muted-note">${escapeHtml(first.name)} and a second river: the species they share, those found in only one, climate and habitat.</p>
    <input id="versus-q" type="search" autocomplete="off" spellcheck="false" placeholder="Rhine, Potomac, Mekong…" aria-label="The other river" role="combobox" aria-expanded="false" aria-controls="versus-list" />
    <ul id="versus-list" class="versus-list" role="listbox" aria-label="Rivers"></ul>
    <p class="muted-note" id="versus-note" role="status"></p>
    <p class="versus-more">${tried.length ? `<span class="muted-note">Or try</span> ` : ""}${tried.map((r) => `<button type="button" class="life-chip" ${great ? `data-fill="${escapeHtml(r.name)}"` : `data-versus="${escapeHtml(r.id)}"`} title="${escapeHtml(r.why)}">${escapeHtml(r.name)}</button>`).join("")}
      <button type="button" class="link-btn" id="versus-map">Click it on the map instead</button></p>`;
  // 2026-12-25: a basin of medium size is a stretch of the great river: the button says which one it opens
  if (!great) void loadWorldNames().then(() => body.querySelectorAll(".versus-more [data-versus]").forEach((b: any) => {
    const named = String((withBasinName(basinNames, { hybas_id: b.dataset.versus, basin_name: `Basin ${b.dataset.versus}` }) as any).basin_name || "");
    if (named && !/^Basin /.test(named)) b.textContent = named;
  }));
  const input: any = getEl("versus-q");
  const list = getEl("versus-list")!;
  const note = getEl("versus-note")!;
  let hits: any[] = [];
  let at = 0;
  let seq = 0;
  const pick = async (id: string) => {
    dialog.close();
    if (id === first.id) return;
    if (state.pinned && state.pinned.id !== first.id) togglePin(true);
    if (!state.pinned) togglePin();
    closeReportDrawer();
    toolGuide(`Opening the second river beside ${escapeHtml(first.name)}…`, 15000);
    await openRiverFromLink(id);
    const now = currentSnapshot();
    if (now && now.id === id) { toolGuide(""); showComparison(); }
    else toolGuide("That basin could not be opened. Try again, or click it on the map.", 9000);
  };
  const draw = () => {
    input.setAttribute("aria-expanded", String(Boolean(hits.length)));
    list.innerHTML = hits.map((h, i) => `<li role="option" aria-selected="${i === at}" class="ask-hit${i === at ? " on" : ""}" data-versus="${escapeHtml(h.act.id)}"><strong>${escapeHtml(h.label)}</strong><span>${escapeHtml(h.detail)}</span></li>`).join("");
  };
  input.addEventListener("input", async () => {
    const mine = ++seq;
    const q = String(input.value || "").trim();
    if (q.length < 2) { hits = []; note.textContent = ""; draw(); return; }
    if (!worldNames) note.textContent = "Loading the river names…";
    await loadSearchNames();
    if (mine !== seq) return;
    // a great river with great rivers first, then with the basins of medium size; the report says when sizes differ
    const all = [...(great ? basinItems(basinNames, q, "03", 4, inWords).map((h) => ({ ...h, label: `${h.label}: the whole basin` })) : []), ...basinItems(basinNames, q, "06", 7, inWords)];
    hits = all.filter((h) => String(h.act.id) !== first.id);
    const own = hits.length < all.length;
    at = 0;
    note.textContent = own ? `${first.name} is the river you have open.${hits.length ? " Others of that name:" : ""}` : hits.length ? "" : `No river called “${q}” found.`;
    draw();
  });
  input.addEventListener("keydown", (e: any) => {
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && hits.length) { e.preventDefault(); at = (at + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length; draw(); }
    else if (e.key === "Enter" && hits[at]) { e.preventDefault(); void pick(String(hits[at].act.id)); }
  });
  body.onclick = (e: any) => { const fill = e.target.closest("[data-fill]"); if (fill) { input.value = fill.dataset.fill; input.focus(); input.dispatchEvent(new Event("input")); return; } const b = e.target.closest("[data-versus]"); if (b) void pick(String(b.dataset.versus)); };
  getEl("versus-map")?.addEventListener("click", () => {
    dialog.close();
    if (state.pinned && state.pinned.id !== first.id) togglePin(true);
    if (!state.pinned) togglePin();
    closeReportDrawer();
    toolStore(waitingText("basins", Date.now()));
    toolNext("basins");
  });
  getEl("versus-close")!.onclick = () => dialog.close();
  dialog.onkeydown = (e: KeyboardEvent) => { if (e.key === "Escape") e.stopPropagation(); };
  dialog.onclick = (e: any) => { if (e.target === dialog) dialog.close(); };
  dialog.showModal();
  input.focus();
}

function togglePin(forceOff?: boolean): void {
  const snap = currentSnapshot();
  if (forceOff || (state.pinned && snap && state.pinned.id === snap.id)) {
    state.pinned = null;
    pinnedShard = ""; // 2026-12-21: nothing of the old pin left for the address (staging: pin= stayed after the chip's ×)
  } else if (snap) {
    state.pinned = snap;
    pinnedBasin = { props: state.report.props, shard: state.report.shard };
    pinnedShard = (reportParams() || {}).shard || "";
  }
  setPinnedHighlight();
  scheduleUrlSync();
  renderFilterChips(); // 2026-12-21: the reference chip
  if (state.report && state.report.kind === "basin") {
    void loadAndRenderBasinShard(state.report.props, state.report.level).then(() => writeUrlNow());
    if (!getEl("report-drawer")?.classList.contains("hidden")) renderReport();
  }
  writeUrlNow();
}

/** 2026-12-21: the address at once, not after scheduleUrlSync's half second (for changes people check in the address bar). */
function writeUrlNow(): void {
  if (!state.viewReady) return;
  if (urlTimer) { clearTimeout(urlTimer); urlTimer = null; }
  try {
    window.history.replaceState(window.history.state, "", viewLink(!getEl("report-drawer")?.classList.contains("hidden"), embedMode, true));
  } catch (_err) {
    // Some embedded contexts refuse history changes.
  }
}

/** Purple dashed outline of the pinned basin on its level's layers. */
// --- Stage 15 part 1: river network tracing --------------------------------------------------

function networkEntry(level: string): any {
  const n: any = state.manifest ? (state.manifest.layers as any).network : null;
  return n ? n[level] : null;
}

function traceButtonsHtml(level: string): string {
  if (!networkEntry(level)) return "";
  const t = state.trace;
  return `<div class="trace-row"><span class="muted-note">Trace the river:</span>
      <button type="button" class="btn btn-small btn-ghost" data-trace="down">Downstream</button>
      <button type="button" class="btn btn-small btn-ghost" data-trace="up">Upstream</button>
      <button type="button" class="btn btn-small btn-ghost" data-trace="system">River system</button></div>
    <div id="trace-status" class="trace-status">${t.kind ? traceStatusHtml() : ""}</div>`;
}

function traceStatusHtml(): string {
  const t = state.trace;
  if (!t.kind) return "";
  if (t.kind === "upsp") {
    return `<strong>${(t as any).near ? "On the same river as" : "Recorded upstream of"} basin ${escapeHtml(t.id)}</strong>: ${escapeHtml(t.summary)} (orange; this basin dark)
    <div class="btn-row"><button type="button" class="btn btn-small btn-ghost" id="trace-zoom">Zoom to it</button>
    <button type="button" class="btn btn-small btn-ghost" id="trace-clear">Clear</button></div>`;
  }
  const label = t.kind === "down" ? "Downstream" : t.kind === "up" ? "Upstream" : "River system";
  return `<strong>${label} of basin ${escapeHtml(t.id)}</strong> (${escapeHtml(levelLabel(Number(t.level)).toLowerCase())}): ${escapeHtml(t.summary)}
    <div class="btn-row"><button type="button" class="btn btn-small btn-ghost" id="trace-zoom">Zoom to it</button>
    <button type="button" class="btn btn-small btn-ghost" id="trace-clear">Clear trace</button></div>`;
}

function wireTraceButtons(level: string, id: string, main: string): void {
  document.querySelectorAll("[data-trace]").forEach((b: any) =>
    b.addEventListener("click", () => void setTrace(String(b.dataset.trace), level, id, main)));
  wireTraceStatus();
}

function wireTraceStatus(): void {
  getEl("trace-clear")?.addEventListener("click", () => clearTrace());
  getEl("trace-zoom")?.addEventListener("click", () => zoomToTrace());
}

async function loadNetwork(level: string, main: string): Promise<any> {
  const entry = networkEntry(level);
  if (!entry) return null;
  const cache = state.networks[level] || (state.networks[level] = { net: null, loaded: new Set() });
  const path = entry.path || (entry.template ? String(entry.template).replace("{bucket}", String(bucketOf(main, Number(entry.buckets) || 0))) : "");
  if (!path) return null;
  if (!cache.loaded.has(path)) {
    const doc = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, path), 30000);
    cache.net = addNetwork(cache.net, doc);
    cache.loaded.add(path);
  }
  return cache.net;
}

async function setTrace(kind: string, level: string, id: string, main: string): Promise<void> {
  const status = getEl("trace-status");
  if (status) status.innerHTML = `<span class="muted-note">Loading the river network…</span>`;
  let net: any = null;
  try {
    net = await loadNetwork(level, main);
  } catch (err: any) {
    if (status) status.innerHTML = `<span class="muted-note">Could not load the river network: ${escapeHtml(err?.message || err)}</span>`;
    return;
  }
  if (!net || !net.byId.has(id)) {
    if (status) status.innerHTML = `<span class="muted-note">This basin is not in the river network file.</span>`;
    return;
  }
  let ids: string[] = [];
  let depth: any = null;
  if (kind === "down") ids = traceDown(net, id);
  else if (kind === "up") { depth = traceUp(net, id); ids = [...depth.keys()]; }
  else ids = riverSystem(net, id);
  state.trace = { kind, level, id, main: main || net.byId.get(id).main, ids: ids.slice(0, 30000), depth, summary: traceSummary(net, kind, ids, id) };
  applyTraceLayers();
  if (status) status.innerHTML = traceStatusHtml();
  wireTraceStatus();
  scheduleUrlSync();
}

function clearTrace(): void {
  state.trace = { kind: "", level: "", id: "", main: "", ids: [], depth: null, summary: "" };
  applyTraceLayers();
  const status = getEl("trace-status");
  if (status) status.innerHTML = "";
  scheduleUrlSync();
}

function zoomToTrace(): void {
  const t = state.trace;
  const cache = state.networks[t.level];
  const map = state.mapInstance;
  if (!t.kind || !cache || !cache.net || !map) return;
  const b = traceBounds(cache.net, t.ids);
  if (b) map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 40, maxZoom: 9, duration: 600 });
}

function applyTraceLayers(attempt = 0): void {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return;
  for (let i = 0; i < 8; i++) {
    if (map.getLayer(`trace-line-${i}`)) map.removeLayer(`trace-line-${i}`);
    if (map.getLayer(`trace-fill-${i}`)) map.removeLayer(`trace-fill-${i}`);
  }
  if (map.getLayer("trace-dams")) map.removeLayer("trace-dams");
  if (map.getSource("trace-dams")) map.removeSource("trace-dams");
  const t = state.trace;
  if (attempt === 0) renderChoroplethLegend(); // 2026-12-15: the key follows the trace
  if (!t.kind || !t.ids.length) return;
  const entry = state.levelLayers[t.level];
  const ready = entry && entry.fill.some((id: string) => map.getLayer(id));
  if (!ready) {
    // A shared link can arrive before the basin layers exist; try again shortly.
    if (attempt < 30) setTimeout(() => applyTraceLayers(attempt + 1), 500);
    return;
  }
  if (!map.getStyle()) { if (attempt < 30) setTimeout(() => applyTraceLayers(attempt + 1), 500); return; } // 2026-12-19
  const color = t.color || traceExpression(t.kind, t.ids, t.depth, t.id);
  const filter = ["in", ["to-string", ["get", "hybas_id"]], ["literal", t.ids]];
  // Under the record dots, so tracing never hides records.
  const before = styleLayers(map).find((l: any) => l.type === "circle" || l.type === "symbol")?.id;
  entry.fill.forEach((fillId: string, i: number) => {
    const layer = map.getLayer(fillId);
    if (!layer) return;
    // 2026-12-15: a climate match is worldwide, so it shows at every zoom its tile archive covers, not only where the
    // map switches to level 6; other traces follow their level's layer (its level and archive zooms).
    // 2026-12-25: basins at risk too: the key stood over an unmarked world
    const world = t.kind === "climate" || t.kind === "risk";
    const zooms: any = world ? partZoomProps(fillId) : {};
    if (!world) {
      if (typeof layer.minzoom === "number") zooms.minzoom = layer.minzoom;
      if (typeof layer.maxzoom === "number") zooms.maxzoom = layer.maxzoom;
    }
    // 2026-12-14: from the shared base, only the basins the map does not have (no basin traced twice)
    const f = withBaseExclusion(filter, fillId, t.level);
    map.addLayer({ id: `trace-fill-${i}`, type: "fill", source: layer.source, "source-layer": layer.sourceLayer,
      ...zooms, filter: f, paint: { "fill-color": color, "fill-opacity": 0.55 } }, before);
    map.addLayer({ id: `trace-line-${i}`, type: "line", source: layer.source, "source-layer": layer.sourceLayer,
      ...zooms, filter: f, paint: { "line-color": color, "line-width": 1.2 } }, before);
  });
  // 2026-12-24: the dams on the way (risk.ts), over everything else
  if (t.kind === "risk" && t.dams && t.dams.dams.length) {
    map.addSource("trace-dams", { type: "geojson", data: { type: "FeatureCollection", features: t.dams.dams.map((d: any) => ({
      type: "Feature", geometry: { type: "Point", coordinates: [d.lon, d.lat] }, properties: { i: t.dams.dams.indexOf(d) } })) } });
    map.addLayer({ id: "trace-dams", type: "circle", source: "trace-dams", paint: { "circle-color": DAM_COLOR, "circle-stroke-color": "#ffffff",
      "circle-stroke-width": 2, "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 4, 8, 8] } });
  }
}

/** 2026-12-14: the shared base's basins the map has, by level, left out of the base's drawing (basemerge.ts). Until
 * the list arrives the base draws nothing; if it cannot be read, the base draws every basin (some twice) rather than
 * leaving empty basins out. */
async function loadRecordBasins(map: any, base: any): Promise<void> {
  let levels: Record<string, string[]> | null = null;
  try {
    const path = base.record_basins && base.record_basins.path;
    if (path) levels = ((await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, path), 20000)) as any).levels || null;
  } catch (_err) {
    levels = null;
  }
  const apply = () => {
    for (const [key, entry] of Object.entries(state.levelLayers) as [string, any][]) {
      const excl = levels ? excludeMapBasins(levels[key]) : null;
      state.baseExclude[key] = excl;
      for (const id of entry.base || []) if (map.getLayer(id)) map.setFilter(id, excl);
    }
    if (state.trace && state.trace.kind) applyTraceLayers();
    applyParentOutlines(); // 2026-12-15: their filters follow the base's
  };
  if (map.loaded()) apply(); else map.once("load", apply);
}

/** A derived layer's filter, with the base's exclusion when the layer is drawn from a base source. */
/** 2026-12-15: the zooms a basin layer's tile archive draws at, for a highlight drawn from the same tiles (an
 * overview archive stretched under the detailed ones gave a selected basin a rough double outline). */
function partZoomProps(layerId: string): any {
  const z = state.partZoom[layerId];
  const out: any = {};
  if (!z) return out;
  if (z[0] > 0) out.minzoom = z[0];
  if (z[1] < 24) out.maxzoom = z[1];
  return out;
}

function withBaseExclusion(filter: any, fillId: string, levelKey: string): any {
  if (!fillId.startsWith("base-")) return filter;
  const excl = state.baseExclude ? state.baseExclude[levelKey] : null;
  return excl ? ["all", filter, excl] : filter;
}

/** 2026-12-14: an expedition story's route (storyroute.ts): a dashed line through numbered stops above the records;
 * the step's own stops lit, the others dimmed. Added on first use, updated after. */
function drawStoryRoute(map: any, route: any, active: number[] | undefined): void {
  const sid = "story-route";
  if (!map.getSource(sid)) {
    map.addSource(sid, { type: "geojson", data: routeGeoJSON(route) });
    map.addLayer({ id: "story-route-line", type: "line", source: sid, filter: ["==", ["get", "kind"], "line"],
      paint: { "line-color": "#0b2538", "line-width": 2.2, "line-dasharray": [2, 1.5], "line-opacity": 0.85 } });
    map.addLayer({ id: "story-route-stop", type: "circle", source: sid, filter: ["==", ["get", "kind"], "stop"],
      paint: { "circle-radius": 10, "circle-color": "#ffffff", "circle-stroke-color": "#0b2538", "circle-stroke-width": 2 } });
    map.addLayer({ id: "story-route-num", type: "symbol", source: sid, filter: ["==", ["get", "kind"], "stop"],
      layout: { "text-field": ["get", "mark"], "text-size": 12, "text-font": LETTER_FONT, "text-allow-overlap": true, "icon-allow-overlap": true },
      paint: { "text-color": "#0b2538" } });
  }
  map.setPaintProperty("story-route-stop", "circle-color", activeStopsExpr(active, "#f59e0b", "#ffffff"));
  map.setPaintProperty("story-route-stop", "circle-opacity", activeStopsExpr(active, 1, 0.55));
  map.setPaintProperty("story-route-stop", "circle-stroke-opacity", activeStopsExpr(active, 1, 0.55));
  map.setPaintProperty("story-route-num", "text-opacity", activeStopsExpr(active, 1, 0.55));
}

// --- 2026-12-14: full screen on phones and in embeds (fullscreen.ts) ------------------------------------------------
let hostFullscreen = false;
let hostAnswered = false;
let stretched = false;
let fullscreenBtn: HTMLButtonElement | null = null;

function nativeFullscreenElement(): Element | null {
  const d: any = document;
  return d.fullscreenElement || d.webkitFullscreenElement || null;
}

function syncFullscreenButton(): void {
  const on = Boolean(nativeFullscreenElement()) || hostFullscreen || stretched;
  if (!fullscreenBtn) return;
  // 2026-12-14: keeps bm-fullscreen-btn, which tells a running tour that this press is not the viewer taking over
  fullscreenBtn.className = `${on ? "maplibregl-ctrl-shrink" : "maplibregl-ctrl-fullscreen"} bm-fullscreen-btn`;
  fullscreenBtn.title = on ? "Exit full screen" : "Full screen";
  fullscreenBtn.setAttribute("aria-label", fullscreenBtn.title);
  fullscreenBtn.setAttribute("aria-pressed", String(on));
}

function fullScreenControl(map: any): any {
  const toggle = async () => {
    lastFullscreenChange = Date.now(); // 2026-12-14: from the press, before the browser reports the change
    const d: any = document;
    if (nativeFullscreenElement()) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
    if (hostFullscreen) { postToHost({ type: "basinmap:fullscreen", on: false, version: EMBED_API_VERSION }); return; }
    if (stretched) { stretched = false; map.getContainer().classList.remove("maplibregl-pseudo-fullscreen"); map.resize(); syncFullscreenButton(); return; }
    const root: any = document.documentElement;
    const plan = fullscreenPlan({
      canNative: Boolean((d.fullscreenEnabled || d.webkitFullscreenEnabled) && (root.requestFullscreen || root.webkitRequestFullscreen)),
      embed: embedMode, framed: window.parent !== window, narrow: window.innerWidth <= SHEET_MAX_WIDTH, hostAnswered,
    });
    if (plan === "native-page" || plan === "native-map") {
      const el: any = plan === "native-page" ? root : map.getContainer();
      try { await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: "hide" }) : el.webkitRequestFullscreen()); return; } catch (_err) { /* below */ }
    }
    if (plan === "ask-host" || (embedMode && window.parent !== window)) {
      postToHost({ type: "basinmap:fullscreen", on: true, version: EMBED_API_VERSION });
      await new Promise((r) => setTimeout(r, HOST_ANSWER_MS));
      if (hostFullscreen) return;
      window.open(fullMapUrl(window.location.href), "_blank", "noopener");
      return;
    }
    if (plan === "new-tab") { window.open(fullMapUrl(window.location.href), "_blank", "noopener"); return; }
    stretched = true; // the full site where the browser cannot: the map over the page, as before
    map.getContainer().classList.add("maplibregl-pseudo-fullscreen");
    map.resize();
    syncFullscreenButton();
  };
  return {
    onAdd() {
      const box = document.createElement("div");
      box.className = "maplibregl-ctrl maplibregl-ctrl-group";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.innerHTML = '<span class="maplibregl-ctrl-icon" aria-hidden="true"></span>';
      btn.classList.add("bm-fullscreen-btn");
      btn.addEventListener("click", () => { void toggle(); });
      box.appendChild(btn);
      fullscreenBtn = btn;
      syncFullscreenButton();
      const onChange = () => { lastFullscreenChange = Date.now(); syncFullscreenButton(); setTimeout(() => map.resize(), 50); };
      document.addEventListener("fullscreenchange", onChange);
      document.addEventListener("webkitfullscreenchange", onChange);
      return box;
    },
    onRemove() { fullscreenBtn = null; },
  };
}

function setPinnedHighlight(): void {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return;
  for (let i = 0; i < 8; i++) if (map.getLayer(`pinned-outline-${i}`)) map.removeLayer(`pinned-outline-${i}`);
  const p = state.pinned;
  if (!p) return;
  const entry = state.levelLayers[p.level];
  if (!entry) return;
  entry.fill.forEach((fillId: string, i: number) => {
    const layer = map.getLayer(fillId);
    if (!layer) return;
    map.addLayer({
      id: `pinned-outline-${i}`, type: "line", source: layer.source, "source-layer": layer.sourceLayer, ...partZoomProps(fillId),
      filter: ["==", ["to-string", ["get", "hybas_id"]], p.id],
      paint: { "line-color": "#7c3aed", "line-width": 3, "line-dasharray": [2, 1.2] },
    });
  });
}

// 2026-12-24: the two basins of a comparison over every map (similarity.ts); until both are read, the open map's counts
let pinnedBasin: { props: any; shard: any } | null = null;
let faunaScope: FaunaScope = "wild";
const faunas: { key: string; lives: LifeRead[] | null; reading: Promise<void> | null } = { key: "", lives: null, reading: null };

/** Reads both basins once; drawn again when they are in. Resolves at once when there is nothing to compare or to read. */
function readFaunas(): Promise<void> {
  const r = state.report;
  const p = state.pinned;
  const from = pinnedBasin;
  if (!r || r.kind !== "basin" || !p || !from || String(from.props.hybas_id) !== p.id || p.id === String(r.props.hybas_id)) return Promise.resolve();
  const key = `${state.dataset ? state.dataset.id : ""}|${p.level}:${p.id}|${r.level}:${r.props.hybas_id}`;
  if (faunas.key === key && faunas.reading) return faunas.reading;
  Object.assign(faunas, { key, lives: null });
  faunas.reading = Promise.all([readLife(from.props, p.level, from.shard), readLife(r.props, r.level, r.shard)])
    .then((lives) => {
      if (faunas.key !== key) return;
      faunas.lives = lives;
      if (state.report && state.report.kind === "basin") redrawReport();
    })
    .catch(() => undefined); // the open map's counts stay
  return faunas.reading;
}

/** The pinned basin and this one, when both have been read. */
function comparedFaunas(): [Fauna, Fauna] | null {
  const snap = currentSnapshot();
  const p = state.pinned;
  const key = snap && p ? `${state.dataset ? state.dataset.id : ""}|${p.level}:${p.id}|${snap.level}:${snap.id}` : "";
  if (!snap || !p || faunas.key !== key || !faunas.lives) return null;
  const of = (name: string, { life, unread, downloads }: LifeRead): Fauna =>
    ({ name, unread, downloads, records: life.records, species: shownLife(life) });
  return [of(p.name, faunas.lives[0]), of(snap.name, faunas.lives[1])];
}

function comparisonSectionHtml(): string {
  const snap = currentSnapshot();
  const p = state.pinned;
  if (!snap || !p || p.id === snap.id) return "";
  void readFaunas();
  const two = comparedFaunas();
  const rows = compareRows(p, snap, state.monthIndex, two && faunaRows(...two));
  const monthOpts = MONTH_NAMES.map((m, i) => `<option value="${i}"${i === state.monthIndex ? " selected" : ""}>${m}</option>`).join("");
  return `<section class="report-section compare-section">
    <h3>Compared with ${escapeHtml(p.name)}</h3>
    ${two ? faunaHtml(...two, faunaScope, escapeHtml) : `<p class="muted-note busy-line">Reading both basins on every map…</p>`}
    <div class="checklist-controls"><label for="report-compare-month" class="muted-note">Month</label>
      <select id="report-compare-month" aria-label="Month to compare">${monthOpts}</select>
      <button id="report-copy-compare" class="btn btn-small btn-ghost" type="button">Copy comparison</button></div>
    <div class="table-scroll"><table class="species-table compare-table">
      <thead><tr><th></th><th>${escapeHtml(p.name)}<div class="muted-note">reference</div></th><th>This basin</th><th>Difference</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td>${escapeHtml(r.label)}</td><td>${escapeHtml(r.a)}</td><td>${escapeHtml(r.b)}</td><td class="diff">${escapeHtml(r.diff)}</td></tr>`).join("")}</tbody>
    </table></div>
    <p class="muted-note">Difference = this basin minus the reference${p.level !== snap.level ? ` (note: the reference is a different basin level, ${escapeHtml(levelLabel(Number(p.level)).toLowerCase())})` : ""}. Percentages differ in percentage points (pp); rock types are not subtracted; a missing value gives no difference. Whole sub-basin, long-term values.</p>
  </section>`;
}

async function copyText(text: string, done: string): Promise<void> {
  const status = getEl("report-full-status");
  try {
    await navigator.clipboard.writeText(text);
    if (status) status.textContent = done;
  } catch (_err) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_e) {
      ok = false;
    }
    ta.remove();
    if (status) status.textContent = ok ? done : "Copying is blocked in this browser; select the text in the report instead.";
  }
}

/** Drawers sit directly under the header, whose height changes when it wraps (narrow windows, sign-in). */
function placeDrawersUnderHeader(): void {
  const header = document.querySelector(".top-bar");
  if (header) document.documentElement.style.setProperty("--header-bottom", `${Math.round(header.getBoundingClientRect().bottom)}px`);
}

/** 2026-12-18: the host shows species and basin pages itself (basinmap:host openReport). */
let hostOpensReports = false;
/** 2026-12-19: true while the frame opens the report named in its own address (?report=…). That report is the
 * host's page already, so it is never sent to the host (a host following it moved its visitor to another page, or
 * opened a dialog, with no click). */
let reportFromAddress = false;

/** In an embed whose host offered it, a species or basin page goes to the host (basinmap:openReport) instead of
 * opening in the frame; true when it did. */
function reportToHost(): boolean {
  const r: any = state.report;
  if (!embedMode || !hostOpensReports || !r || (r.kind !== "species" && r.kind !== "basin")) return false;
  if (reportFromAddress) { state.report = null; return true; } // the map stays; nothing goes to the host
  const title = r.kind === "species" ? String(r.row?.name || "") : String(r.props?.basin_name || (r.props?.hybas_id ? `Basin ${r.props.hybas_id}` : "Basin"));
  const key = r.kind === "species" ? String(r.row?.key ?? "") : String(r.props?.hybas_id ?? ""); // 2026-12-19
  postToHost(openReportMessage(viewLink(true), r.kind, title, key, r.kind === "species" ? String(r.row?.name || "") : title));
  return true;
}

/** In such an embed, any link to a species or basin page on basinmap.org goes to the host too. */
function bindReportLinksToHost(): void {
  document.addEventListener("click", (e: any) => {
    if (!embedMode || !hostOpensReports) return;
    const a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    const hit = a ? reportOfLink(a.href) : null;
    if (!hit) return;
    e.preventDefault();
    e.stopPropagation();
    const name = hit.kind === "species" ? String(state.rowByKey.get(hit.key)?.name || a.textContent || "") : String(a.textContent || "");
    postToHost(openReportMessage(hit.url, hit.kind, a.textContent || "", hit.key, name));
  }, true);
  // 2026-12-19: a genus's ↗ in the dot key (only when the host offered openReport) goes to the host as kind "genus"
  document.addEventListener("click", (e: any) => {
    const b = e.target && e.target.closest ? e.target.closest("[data-host-genus]") : null;
    if (!b || !embedMode || !hostOpensReports) return;
    e.preventDefault();
    e.stopPropagation();
    const genus = String(b.getAttribute("data-host-genus") || "");
    const url = `${siteHome()}?dataset=${encodeURIComponent(state.dataset ? state.dataset.id : "default")}&taxon=${encodeURIComponent(`genus:${genus}`)}`;
    postToHost(openReportMessage(url, "genus", genus, "", genus));
  }, true);
}

// --- 2026-12-25: the browser's Back closes the open basin or report --------------------------------------------------

/** One entry in the browser's history for "something is open": Back closes it, and the next Back leaves as before. Only for
 *  what a visitor opens on the full site: a link that opens a river or a report adds none, nor does an embedded map. */
let backGuard = typeof window !== "undefined" && Boolean(window.history.state?.bmOpen); // true after a reload with a basin open
let fromHistory = false;

function guardBack(): void {
  if (backGuard || fromHistory || embedMode || window.parent !== window || !state.viewReady) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try { window.history.pushState({ bmOpen: true }, ""); backGuard = true; } catch (_err) { /* Back leaves, as before */ }
}

const drawerOpen = () => !getEl("report-drawer")?.classList.contains("hidden");

function closeBasinCard(): void {
  cardTicket++; // an answer on its way fills nothing
  state.report = null;
  const box = getEl("basin-scalars");
  if (box) box.innerHTML = `<p class="muted-note">Click a river basin on the map to see its species, its records and its habitat.</p>`;
  for (const id of ["basin-shard-details", "basin-ids"]) { const el = getEl(id); if (el) el.innerHTML = ""; }
  syncBasinHighlight();
  // after the sheet has seen its text change, which raises it
  if (document.body.classList.contains("sheet")) setTimeout(() => document.querySelector<HTMLElement>("[data-sheet-close]")?.click(), 60);
}

/** Back or Forward between the map and what was opened on it: show what that entry's address says. */
async function onHistoryStep(e: PopStateEvent): Promise<void> {
  const now = Boolean(e.state?.bmOpen);
  if (now === backGuard) return; // the photo viewer's own step, or a hash
  backGuard = now;
  const open = drawerOpen() || state.report?.kind === "basin";
  if (!now && !open) { window.history.back(); return; } // closed by its own button before: this press is meant to leave
  const search = window.location.search;
  const river = (/[?&]river=(\d{10})(&|$)/.exec(search) || [])[1];
  getEl("frv-close")?.click();
  if (drawerOpen()) closeReportDrawer();
  fromHistory = true;
  try {
    if (/[?&]report=/.test(search)) { if (await openReportFromLink()) return; }
    else if (river) { if (!(state.report?.kind === "basin" && String(state.report.props.hybas_id) === river)) await openRiverFromLink(river, undefined, true);
      if (state.report?.kind === "basin" && String(state.report.props.hybas_id) === river) return; }
    closeBasinCard();
  } finally {
    fromHistory = false;
    scheduleUrlSync();
  }
}

let reportFrom: HTMLElement | null = null; // what was pressed to open the report: the keyboard goes back there

function openReportDrawer(): void {
  const drawer = getEl("report-drawer");
  if (!drawer) return;
  if (reportToHost()) return; // 2026-12-18
  guardBack();
  placeDrawersUnderHeader();
  scheduleUrlSync();
  getEl("contrib-drawer")?.classList.add("hidden");
  const from = document.activeElement;
  if (drawer.classList.contains("hidden")) reportFrom = from instanceof HTMLElement && from !== document.body ? from : null;
  drawer.classList.remove("hidden");
  if (!embedMode) roomForReport(true); // 2026-12-26
  renderReport();
  fitKeys();
  if (embedMode) syncEmbedReportHead();
  getEl("report-close")?.focus();
}

/** The keys stay left of an open report instead of running under it. */
function fitKeys(): void {
  if (embedMode) return;
  const hud = document.querySelector(".map-overlay-hud") as HTMLElement | null;
  const drawer = getEl("report-drawer") as HTMLElement | null;
  const around = hud?.parentElement?.getBoundingClientRect();
  if (!hud || !drawer || !around) return;
  const under = drawer.classList.contains("hidden") ? 0 : around.right - drawer.getBoundingClientRect().left;
  const tight = under > 0 && around.width - under > 200;
  hud.style.right = tight ? `${Math.round(under + 12)}px` : "";
  hud.classList.toggle("beside-report", tight);
  // 2026-12-25: the two keys stand one on the other there: when they take more than two fifths of the map, the dots' key folds to its title
  if (!tight) { if (keyFoldedBeside) { keyFoldedBeside = mapKeyAutoFolded = false; renderMapKey(); } return; }
  if (!mapKeyFolded && !mapKeyAutoFolded && !keyOpenedBeside && !getEl("hud-dotkey")?.classList.contains("hidden") && hud.getBoundingClientRect().height > around.height * 0.4) {
    keyFoldedBeside = mapKeyAutoFolded = true;
    renderMapKey();
  }
}
let keyFoldedBeside = false;
let keyOpenedBeside = false; // the visitor opened it again: leave it

/** 2026-12-18: an embed opens species and basin pages inside the frame: the close button says it goes back to the
 * map, and one link opens the same page on basinmap.org. */
function syncEmbedReportHead(): void {
  const close = getEl("report-close");
  if (close) { close.textContent = "← Map"; close.setAttribute("aria-label", "Back to the map"); }
  let link = getEl("report-onsite") as HTMLAnchorElement | null;
  if (!link && close) {
    link = document.createElement("a");
    link.id = "report-onsite";
    link.className = "btn btn-small btn-ghost";
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "basinmap.org ↗";
    link.title = "Open this page on basinmap.org in a new tab";
    close.parentElement?.insertBefore(link, close);
  }
  if (link) link.href = viewLink(true);
}

/** 2026-12-24: the header's "About the data" box; true when it was open. */
function closeDataStatus(): boolean {
  const box = getEl("data-status") as HTMLDetailsElement | null;
  if (!box || !box.open) return false;
  box.open = false;
  box.querySelector("summary")?.focus();
  return true;
}

/** 2026-12-24: beside an open drawer the map gives up the part it would cover, so its tools and keys stay in sight (wide
 *  screens; the map notices its new size by itself). Too narrow a map stays under the drawer as before. */
function watchDrawers(): void {
  const view = document.querySelector(".map-viewport") as HTMLElement | null;
  const drawers = ["report-drawer", "loc-drawer", "contrib-drawer"].map((id) => getEl(id)).filter(Boolean) as HTMLElement[];
  if (embedMode || !view || !view.parentElement || typeof ResizeObserver === "undefined") return;
  const fit = () => {
    const space = view.parentElement!.getBoundingClientRect();
    const inspector = document.querySelector(".inspector") as HTMLElement | null;
    const right = window.innerWidth > 1024 ? inspector?.offsetWidth || 0 : 0;
    const widest = Math.max(0, ...drawers.map((d) => d.offsetWidth)); // 0 while hidden
    const left = view.getBoundingClientRect().left;
    const cover = window.innerWidth > 1024 ? Math.max(0, widest - right) : 0;
    const room = space.right - right - left - cover;
    view.style.marginRight = cover && room >= 420 ? `${cover}px` : "";
  };
  const ro = new ResizeObserver(fit);
  for (const el of [...drawers, view.parentElement, document.querySelector(".inspector"), document.querySelector(".sidebar")]) if (el) ro.observe(el);
}

function closeReportDrawer(): void {
  const drawer = getEl("report-drawer");
  const back = drawer?.contains(document.activeElement) ? reportFrom : null;
  drawer?.classList.add("hidden");
  if (!embedMode) roomForReport(false);
  if (back?.isConnected && back.getClientRects().length) back.focus({ preventScroll: true });
  fitKeys();
  titleInWords();
  scheduleUrlSync();
}

function openBasinReport(): void {
  if (!state.report) return;
  openReportDrawer();
}

/** 2026-12-21: what the report drawer last showed; a different report starts scrolled to its top. */
let reportShown = "";

function renderReport(): void {
  const id = reportIdentity(state.report);
  const changed = id !== reportShown;
  reportShown = id;
  renderReportBody();
  titleInWords();
  const body = getEl("report-body");
  if (body && changed) body.scrollTop = 0;
  watchReportSections();
}

/** 2026-12-21: the details card says what it holds ("Basin details"), so a host page's own "Details" for its points
 *  is not mistaken for it. */
function syncDetailsHeading(kind: string): void {
  const text = detailsHeading(kind);
  for (const el of document.querySelectorAll<HTMLElement>(".embed-details-head > strong, .sheet-head > strong")) {
    if (el.textContent !== text) el.textContent = text;
  }
}

/** 2026-12-21: the sticky row of section links, rebuilt whenever the report's headings change (parts load later). */
function syncReportJump(): void {
  const body = getEl("report-body");
  if (!body) return;
  const heads = [...body.querySelectorAll("h3")].filter((h: any) => !h.closest(".report-jump") && h.textContent.trim()) as any[];
  const links = jumpLinks(heads.map((h) => h.textContent));
  const sig = links.map((l) => `${l.index}:${l.label}`).join("|");
  const old: any = body.querySelector(":scope > .report-jump");
  if (old && old.getAttribute("data-sig") === sig) return;
  if (old) old.remove();
  if (!links.length) return;
  const nav = document.createElement("nav");
  nav.className = "report-jump";
  nav.setAttribute("aria-label", "Sections of this report");
  nav.setAttribute("data-sig", sig);
  nav.innerHTML = links.map((l) => `<button type="button" class="rj-link" data-rj="${l.index}">${escapeHtml(l.label)}</button>`).join("");
  nav.addEventListener("click", (e: any) => {
    const b = e.target.closest("[data-rj]");
    if (!b) return;
    const i = Number(b.getAttribute("data-rj"));
    if (i < 0) { body.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const now = [...body.querySelectorAll("h3")].filter((h: any) => !h.closest(".report-jump") && h.textContent.trim()) as any[];
    now[i]?.scrollIntoView({ block: "start", behavior: "smooth" });
  });
  body.insertBefore(nav, body.firstChild);
  // it takes two or three rows in a narrow report: headings stop below it, whatever its height
  const tall = () => body.style.setProperty("--jump-h", `${Math.ceil(nav.getBoundingClientRect().height)}px`);
  tall();
  if (typeof ResizeObserver === "function") new ResizeObserver(tall).observe(nav);
}

let reportObserver: MutationObserver | null = null;
let reportJumpTimer: any = null;

function watchReportSections(): void {
  const body = getEl("report-body");
  if (!body) return;
  syncReportJump();
  if (reportObserver || typeof MutationObserver === "undefined") return;
  reportObserver = new MutationObserver(() => {
    clearTimeout(reportJumpTimer);
    reportJumpTimer = setTimeout(syncReportJump, 120);
  });
  reportObserver.observe(body, { childList: true, subtree: true });
}

function renderReportBody(): void {
  const body = getEl("report-body");
  const title = getEl("report-title");
  const r = state.report;
  syncBasinHighlight();
  if (!body || !r) return;
  // The address names the report's basin or country: keep it in step when a click switches the open
  // report, not only when the map moves (else a reload or a copied address showed the earlier report).
  scheduleUrlSync();
  getEl("report-full")?.classList.remove("hidden");
  if ((r as any).kind === "maps") {
    renderMapsOverview(body, title);
    return;
  }
  if ((r as any).kind === "view") {
    renderViewSpecies(body, title, r);
    return;
  }
  if ((r as any).kind === "gaps") {
    renderGapList(body, title, r);
    return;
  }
  if ((r as any).kind === "nospecies") {
    if (title) title.textContent = "Not in any map yet";
    getEl("report-full")?.classList.add("hidden");
    body.innerHTML = notCoveredHtml((r as any).key, (r as any).name, escapeHtml);
    return;
  }
  if (r.kind === "country") {
    renderCountryReport(body, title, r);
    return;
  }
  if (r.kind === "countries") {
    renderCountriesReport(body, title, r);
    return;
  }
  if (r.kind === "species") {
    renderSpeciesReport(body, title, r);
    return;
  }
  const props: any = r.props;
  const shard: any = r.shard;
  const manifest: any = state.manifest;
  const lvl = state.levels.find((l) => l.key === r.level);
  if (title) title.textContent = props.basin_name || `Basin ${props.hybas_id}`;
  const env = shard.environment || null;
  // 2026-12-13: the checklist covers every map by default ("This map only" narrows it)
  const multi = state.datasets.length > 1;
  if (multi) loadOtherChecklists(r);
  const whole = multi && onOpeningView(); // 2026-12-25: no single map is chosen there, so "This map only" would mean one nobody asked for
  if (whole) r.scope = "all";
  const allMaps = multi && (r.scope || "all") === "all";
  const ownMap = { id: state.dataset ? String(state.dataset.id) : "default", title: state.dataset ? String(state.dataset.title || state.dataset.id) : "This map", species: shard.species || [] };
  const pool = allMaps && Array.isArray(r.others) ? foldRenamed(mergeChecklists(ownMap, r.others), r.life ? (r.life as LifeRead).life.species : []) : (shard.species || []);
  const doubt = doubtfulOf(r, pool);
  const keyOf = (sp: any) => String(sp.taxonKey);
  const inPool = setApart(pool, keyOf, doubt);
  const listed: any[] = r.apart ? pool : inPool.kept;
  const own = setApart((shard.species || []) as any[], keyOf, doubt);
  const ownListed: any[] = r.apart ? shard.species || [] : own.kept;
  const counts = allMaps && Array.isArray(r.others) ? mergedCounts(listed) : null;
  const species = sortChecklist(filterChecklist(listed, r.query, r.iucn), r.sort);
  const totalSpecies = ownListed.length;
  // the tiles count what the list below them counts: every map, or the open one alone
  const wide = Boolean(counts);
  const reading = whole && !wide; // every map is on its way: no single map's numbers meanwhile
  const tileScope = !multi ? "" : wide || whole ? " · all maps" : " · this map";
  const lifeYears = wide && r.life && r.life.life.minYear ? `${r.life.life.minYear}–${r.life.life.maxYear}` : "";
  const wideFish = wide && r.life ? (r.life as LifeRead).life.species.filter((s) => !NOT_FISH_GROUPS.has(s.group) && (r.apart || livesHere(s))).length : 0;
  const threat = threatOf(wide ? listed : ownListed, r.life);
  // 2026-12-24: the sampling line counts what the tiles and the list count: the scope chosen, without what is set apart
  const effortScope: [any, number] = wide && r.life
    ? [{ species: listed, temporal_histogram: yearsTogether([shard.temporal_histogram, ...(r.others as any[]).filter((o) => o.id !== "invasive-watch").map((o) => o.years)]) }, (r.life as LifeRead).life.records]
    : [{ ...shard, species: ownListed }, Number(props.occurrence_count || 0)];
  const ownSampled = !multi ? "" : wide && r.life ? " on all maps together" : ` on the ${shortTitle(ownMap.title).toLowerCase()} map`;
  const mapsRead = 1 + (Array.isArray(r.others) ? r.others.filter((o: any) => o.id !== ownMap.id).length : 0);
  const scopeTitle = !multi ? "" : reading ? "Reading the lists of every map…" : counts ? `All maps together: ${counts.total.toLocaleString("en-US")} species from the ${mapsRead} map${mapsRead === 1 ? "" : "s"} with records here, introduced ones included`
    : `This map only (${shortTitle(ownMap.title)}): ${totalSpecies.toLocaleString("en-US")} species`;
  const otherSensitive = (sp: any) => {
    const e = r.spMaps && r.spMaps.species ? r.spMaps.species[String(sp.taxonKey)] : null;
    return e && e[2] && e[2].sensitive ? `<span class="sens-badge" title="Threatened, listed by CITES or targeted by collectors. Its public GBIF records stay on the map.">Sensitive</span>` : "";
  };
  const nameCell = (sp: any) => {
    if (sp.own !== false) return speciesNameLink(sp.taxonKey, sp.scientificName);
    const m = sp.maps && sp.maps[0];
    return m ? `<a href="?${escapeHtml(new URLSearchParams({ dataset: m.id, species: String(sp.taxonKey) }).toString())}" title="Open it on the ${escapeHtml(shortTitle(m.title))} map"><em>${escapeHtml(sp.scientificName)}</em></a>` : `<em>${escapeHtml(sp.scientificName)}</em>`;
  };
  const mapCell = (sp: any) => allMaps ? `<td class="map-cell">${(sp.maps || [{ id: ownMap.id, title: ownMap.title }]).map((m: any) =>
    `<span class="map-chip${m.id === ownMap.id ? " map-chip-own" : ""}">${escapeHtml(shortTitle(m.title))}</span>`).join(" ")}</td>` : "";
  const watch = watchListKeys(r.spMaps || speciesMapsDoc);
  if (!r.spMaps && !speciesMapsDoc && multi) void loadSpeciesMaps().then((d) => { if (d && state.report === r) { speciesMapsDoc = d; renderReport(); } });
  const wild = wildIn(r.life?.life);
  const standing = standingIn(r.life?.life);
  const rows = species
    .map((sp: any) => `<tr>
        <td>${nameCell(sp)}<div class="muted-note">${escapeHtml(kindAndFamily(sp.scientificName || "", sp.family || ""))}</div>${doubtBadge(doubt.get(keyOf(sp)))} ${reportBadge(standing(keyOf(sp)))} ${watchBadgeHtml(sp.taxonKey, watch, escapeHtml)} ${sp.own === false ? otherSensitive(sp) : `${statusBadgeHtml(sp.est, escapeHtml)} ${griisBadgeFor(sp.taxonKey, shard.countries, wild(sp.taxonKey))} ${sensitiveBadgeHtml(sensitiveInfo(state.sensitive, sp.taxonKey), escapeHtml)} ${onlyHereBadge(sp, r.level)} ${farBadgeHtml(sp, escapeHtml)}`}</td>
        ${mapCell(sp)}
        <td><span class="iucn-badge iucn-${escapeHtml(sp.iucnRedListCategory || "NE")}">${escapeHtml(sp.iucnRedListCategory || "NE")}</span></td>
        <td class="num">${escapeHtml(Number(sp.count || 0).toLocaleString("en-US"))}</td>
        <td class="num">${sp.firstYear ? `${escapeHtml(sp.firstYear)}–${escapeHtml(sp.lastYear)}` : "–"}</td>
        <td>${referenceLinksHtml(sp.taxonKey, sp.scientificName, 2, standing(keyOf(sp)))}</td>
      </tr>`)
    .join("");

  let climate = "";
  let habitat = "";
  let context = "";
  if (env) {
    const chart = climateChartSvg(env.monthly || {}, 340, 190);
    climate = chart
      ? `<section class="report-section"><h3>Climate through the year</h3>${seasonsLine(env.monthly)}${chart}
         <p class="legend-line"><span class="legend-swatch" style="background:#93c5fd"></span>Precipitation (mm per month)
         <span class="legend-swatch" style="background:#dc2626;border-radius:50%"></span>Mean air temperature (°C)</p>
         ${monthlyTableHtml(env.monthly || {}, escapeHtml)}${seasonSummaryHtml(env.monthly || {})}
         <p class="muted-note">${escapeHtml(CLIMATE_SOURCE)}. ${escapeHtml(CLIMATE_ABOUT)}</p></section>`
      : "";
    const ind = habitatIndicators(manifest, env.scalars || {});
    habitat = `<section class="report-section"><h3>Habitat indicators</h3><ul class="indicator-list">${ind
      .map((i) => `<li><div class="ind-head"><span>${escapeHtml(i.label)}</span><strong>${escapeHtml(i.display)}</strong></div>
        <div class="ind-bar" role="img" aria-label="${escapeHtml(i.label)}: ${escapeHtml(i.display)}"><span style="width:${(i.fraction * 100).toFixed(1)}%"></span></div>
        <small class="muted-note">${escapeHtml(i.note)}</small></li>`)
      .join("")}</ul></section>`;
    const ctx = contextValues(manifest, env.scalars || {}, env.classes || {}, Number(props.sub_area_km2));
    context = ctx.length
      ? `<section class="report-section"><h3>Other basin values</h3><dl class="context-list">${ctx
          .map((c: any) => `<dt>${escapeHtml(c.label)}</dt><dd>${c.url ? `<a href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.display)} ↗</a>` : escapeHtml(c.display)}</dd>`).join("")}</dl></section>`
      : "";
  }

  // 2026-12-27: the years and the datasets of what the report counts: every map's, where the open map's alone used to stand
  const everySampling = wide && r.life ? (r.life as LifeRead).sampling : null;
  const hist: Record<string, number> = everySampling ? everySampling.years : whole ? {} : shard.temporal_histogram || {};
  const years = Object.keys(hist).sort();
  const maxYearCount = Math.max(1, ...years.map((y) => Number(hist[y]) || 0));
  const histBars = years
    .map((yr) => `<div class="hist-col" title="${escapeHtml(yr)}: ${escapeHtml(hist[yr])} records"><div class="hist-bar" style="height:${Math.max(6, Math.round(((Number(hist[yr]) || 0) / maxYearCount) * 100))}%"></div></div>`)
    .join("");
  const sourceList: any[] = everySampling ? everySampling.sources.map((s) => ({ datasetName: s.name, count: s.n })) : whole ? [] : shard.datasets || [];
  const datasets = sourceList.slice(0, 12)
    .map((ds: any) => `<li>${escapeHtml(ds.datasetName)} <span class="muted">(${escapeHtml(ds.count)})</span></li>`).join("");
  const moreDatasets = sourceList.length > 12 ? `<li class="muted">…and ${sourceList.length - 12} more</li>` : "";
  const doi = manifest?.provenance?.gbif_doi || "";
  const atlasSource = manifest?.environment?.source;

  body.innerHTML = `
    ${isStandIn(props) ? `<p class="muted-note stand-in-note">${escapeHtml(STAND_IN_NOTE)}</p>` : ""}
    ${r.life && wide ? compositionHtml(groupsHere((r.life as LifeRead).life.species), escapeHtml) : ""}
    <div class="metric-grid">
      <div class="metric-tile"><div class="metric-label">Records${wide && !r.life && !reading ? " · this map" : tileScope}</div><div class="metric-value">${reading ? "…" : escapeHtml(Number(wide && r.life ? (r.life as LifeRead).life.records : props.occurrence_count || 0).toLocaleString("en-US"))}</div>${wide && r.life ? `<div class="metric-note">with those named only to a genus or family, or set apart</div>` : ""}</div>
      <div class="metric-tile"><div class="metric-label">Species${tileScope}</div><div class="metric-value">${reading ? "…" : escapeHtml((counts ? counts.total : totalSpecies).toLocaleString("en-US"))}</div>${wideFish && counts && wideFish < counts.total
        ? `<div class="metric-note">${escapeHtml(wideFish.toLocaleString("en-US"))} fishes; the rest are ${notFishWords((r.life as LifeRead).life.species)}</div>` : ""}${reading ? "" : apartNote(wide ? inPool.apart.length : own.apart.length, r.apart, true)}</div>
      <div class="metric-tile"><div class="metric-label">Threatened species${tileScope}</div><div class="metric-value">${reading ? "…" : escapeHtml(threat.wild)}</div>${r.life ? `<div class="metric-note">native here, threatened worldwide${threat.other ? `; +${threat.other} introduced or uncertain` : ""}</div>` : ""}</div>
      <div class="metric-tile"><div class="metric-label">Years${wide && !lifeYears ? " · this map" : tileScope}</div><div class="metric-value">${reading ? "…" : lifeYears ? escapeHtml(lifeYears) : props.min_year ? `${escapeHtml(props.min_year)}–${escapeHtml(props.max_year)}` : "undated"}</div></div>
    </div>
    ${env ? tilesHtml(basinTiles(env.scalars, env.monthly, profileConv), escapeHtml) : ""}
    ${reading ? "" : effortHtml(...effortScope, ownSampled, multi && !(wide && r.life))}
    <div id="report-complete"></div>
    <div class="btn-row">
      <button id="report-zoom" class="btn btn-small btn-ghost" type="button">Zoom to basin</button>
      ${whole ? "" : `<button id="report-show-species" class="btn btn-small btn-ghost" type="button" ${totalSpecies && state.speciesRows.length ? "" : "disabled"}>Show these species on the map</button>`}
      <button id="report-csv" class="btn btn-small btn-ghost" type="button">Download checklist (CSV)</button>
      <button id="report-versus" class="btn btn-small btn-ghost" type="button">Compare with another river</button>
      <button id="report-pin" class="btn btn-small btn-ghost" type="button">${state.pinned && state.pinned.id === String(props.hybas_id) ? "Unpin reference" : state.pinned ? "Pin this instead" : "Pin as reference"}</button>
      <button id="report-copy-summary" class="btn btn-small btn-ghost" type="button">Copy summary</button>
    </div>
    ${breakdownHtml(listed.map((sp: any) => ({ iucn: sp.iucnRedListCategory || "NE", origin: statusOf(sp.est) })), escapeHtml, scopeTitle)}
    ${climate}
    ${habitat}
    ${context}
    ${comparisonSectionHtml()}
    <section class="report-section">
      <h3>Species checklist <span class="muted">(${counts
        ? `${species.length === counts.total ? "" : `${species.length} of `}${counts.total}${whole ? ", all maps" : `: ${counts.own} on this map, ${counts.other} from other maps`}`
        : reading ? "…" : `${species.length} of ${totalSpecies}`})</span></h3>
      ${multi ? `<div class="checklist-scope" role="group" aria-label="Which maps">
        <button type="button" class="colour-chip" data-scope="all" aria-pressed="${allMaps}">All maps</button>
        ${whole ? `<span class="muted-note">For one group alone, choose its map under “Map” first.</span>` : `<button type="button" class="colour-chip" data-scope="this" aria-pressed="${!allMaps}">This map only</button>`}
        ${allMaps && r.others === null ? `<span class="muted-note">Adding the other maps' species…</span>` : ""}
        ${allMaps && Array.isArray(r.unread) && r.unread.length ? `<span class="muted-note">Not checked at this basin detail: ${escapeHtml(r.unread.map(shortTitle).join(", "))}</span>` : ""}
      </div>` : ""}
      <div class="checklist-controls">
        <input id="report-q" type="search" placeholder="Filter by name or family" value="${escapeHtml(r.query)}" aria-label="Filter species" />
        <select id="report-iucn" aria-label="IUCN category">
          <option value="">All categories</option>
          <option value="threatened"${r.iucn === "threatened" ? " selected" : ""}>Threatened (CR, EN, VU)</option>
          ${["CR", "EN", "VU", "NT", "LC", "DD", "NE"].map((c) => `<option value="${c}"${r.iucn === c ? " selected" : ""}>${c}</option>`).join("")}
        </select>
        <select id="report-sort" aria-label="Sort species">
          <option value="count"${r.sort === "count" ? " selected" : ""}>Most records</option>
          <option value="name"${r.sort === "name" ? " selected" : ""}>Name</option>
          <option value="family"${r.sort === "family" ? " selected" : ""}>Family</option>
          <option value="iucn"${r.sort === "iucn" ? " selected" : ""}>Most threatened</option>
        </select>
      </div>
      <div class="table-scroll"><table class="species-table">
        <thead><tr><th>Species</th>${allMaps ? "<th>Map</th>" : ""}<th>IUCN</th><th class="num">Records</th><th class="num">Years</th><th></th></tr></thead>
        <tbody>${rows || `<tr><td colspan="${allMaps ? 6 : 5}" class="muted-note">No species match.</td></tr>`}</tbody>
      </table></div>
      ${apartHtml(inPool.apart.map((sp: any) => ({ name: sp.scientificName, count: Number(sp.count || 0), why: doubt.get(keyOf(sp))! })), Boolean(r.apart), escapeHtml, true)}
      ${whole ? "" : onlyHereSummary(shard.species || [], r.level)}
    </section>
    ${years.length ? `<section class="report-section"><h3>Records per year</h3><div class="histogram-bars" role="img" aria-label="Records per year, ${escapeHtml(years[0])} to ${escapeHtml(years[years.length - 1])}">${histBars}</div>
      <div class="hist-axis"><span>${escapeHtml(years[0])}</span><span>${escapeHtml(years[years.length - 1])}</span></div></section>` : ""}
    <section class="report-section" id="basin-elsewhere-report"></section>
    ${datasets ? `<section class="report-section"><h3>Contributing datasets</h3><ul class="dataset-list">${datasets}${moreDatasets}</ul></section>` : ""}
    <section class="report-section method-notes">
      <h3>About these numbers</h3>
      ${isStandIn(props) ? `<p class="muted-note">${standInIdHtml(props, lvl)} · ${escapeHtml(Number(props.sub_area_km2 || 0).toLocaleString("en-US"))} km²</p>` : `<p class="muted-note">${lvl ? `${escapeHtml(levelLabel(lvl.level))} · ` : ""}HYBAS_ID <code>${escapeHtml(props.hybas_id)}</code> ·
      Pfafstetter <code>${escapeHtml(props.pfaf_id)}</code> · ${escapeHtml(Number(props.sub_area_km2 || 0).toLocaleString("en-US"))} km²</p>`}
      <p id="huc8-report" class="muted-note huc8-box"></p>
      <ul>
        <li>Records are GBIF occurrences whose coordinates fall inside this HydroBASINS polygon (Lehner &amp; Grill 2013).
          Species are GBIF species keys; records not identified to species are counted as records only.</li>
        <li>Threatened means IUCN Red List categories CR, EN or VU as reported by GBIF. A basin's records reflect
          where people have sampled, not a complete inventory.</li>
        ${env ? `<li>Climate and habitat values describe the <strong>whole sub-basin</strong> (BasinATLAS v1.0, “s” attributes), not the
          places where the species were recorded. Temperatures and precipitation are WorldClim v1.4 averages (1950–2000); outlet values
          (discharge, regulation) are at the basin's pour point.</li>` : ""}
      </ul>
      <p class="muted-note">Cite: ${wide && r.life ? `GBIF.org occurrence downloads of the maps with records here: ${(r.life as LifeRead).downloads.map(doiLink).join(", ")}` : whole ? "GBIF.org occurrence downloads" : `GBIF.org occurrence download ${doiLink(doi)}`};
        HydroBASINS v1c (Lehner &amp; Grill 2013)${atlasSource ? `; ${escapeHtml(atlasSource.citation || atlasSource.name)} (${escapeHtml(atlasSource.license || "CC BY 4.0")})` : ""}.
        ${wide || whole ? "" : `Release ${escapeHtml(manifest?.current_version || "")}.`}</p>
    </section>`;
  if (!isStandIn(props)) void fillHuc("huc8-report", String(props.hybas_id), r.level, shard.bbox).then((h) => { (r as any).huc = h; });

  getEl("report-q")?.addEventListener("input", (e: any) => {
    r.query = e.target.value;
    rerenderReportKeepingFocus("report-q");
  });
  getEl("report-iucn")?.addEventListener("change", (e: any) => {
    r.iucn = e.target.value;
    renderReport();
  });
  getEl("report-sort")?.addEventListener("change", (e: any) => {
    r.sort = e.target.value;
    renderReport();
  });
  document.querySelectorAll("[data-scope]").forEach((b: any) => b.addEventListener("click", () => {
    r.scope = b.dataset.scope === "this" ? "this" : "all";
    renderReport();
  }));
  bindApart(r);
  getEl("report-zoom")?.addEventListener("click", () => {
    const bb = shard.bbox;
    if (state.mapInstance && Array.isArray(bb)) state.mapInstance.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: 48, duration: 700 });
  });
  getEl("report-show-species")?.addEventListener("click", () => {
    const keys = ownListed.map((sp: any) => sp.taxonKey).filter((k: any) => k !== null && k !== undefined && k !== "" && k !== 0);
    applySelection({ kind: "basin", label: props.basin_name || props.hybas_id, detail: `${keys.length} species`, speciesKeys: keys, norm: "", bbox: shard.bbox } as any);
  });
  getEl("report-pin")?.addEventListener("click", () => togglePin());
  getEl("report-versus")?.addEventListener("click", openVersus);
  fillElsewhere("basin-elsewhere-report", props, r.level, true);
  fillReportCompleteness(r);
  getEl("report-copy-summary")?.addEventListener("click", () => {
    const snap = currentSnapshot();
    if (snap) copyText(summaryText(snap, manifest, reportPageLink()), "Summary copied, with its sources.");
  });
  getEl("report-copy-compare")?.addEventListener("click", () => {
    const snap = currentSnapshot();
    const two = comparedFaunas();
    if (snap && state.pinned) copyText(compareText(state.pinned, snap, compareRows(state.pinned, snap, state.monthIndex, two && faunaRows(...two)), manifest, two ? similarityNote(...two) : ""), "Comparison copied (tab-separated: pastes into a spreadsheet).");
  });
  document.querySelectorAll<HTMLElement>("#report-drawer [data-fauna]").forEach((b) => b.addEventListener("click", () => {
    faunaScope = b.dataset.fauna as FaunaScope;
    renderReport();
    document.querySelector<HTMLElement>(`#report-drawer [data-fauna="${faunaScope}"]`)?.focus();
  }));
  getEl("report-compare-month")?.addEventListener("change", (e: any) => {
    state.monthIndex = Number(e.target.value);
    if (selectedMonthly()) applyBasinPaint();
    refreshBasinSpark();
    renderReport();
  });
  getEl("report-csv")?.addEventListener("click", () => {
    const csv = checklistCsv(species, { title: `${props.basin_name || props.hybas_id} (HYBAS_ID ${props.hybas_id})`, version: manifest?.current_version, doi, authorityOf: authorityOfKey, ...doubtMeta(doubt, r.apart),
      otherDois: allMaps && r.life ? (r.life as LifeRead).downloads : [], standingOf: r.life ? (key: string) => { const s = standing(key); return s ? labelName(s) : ""; } : null });
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), exportFileName(`checklist ${props.basin_name || props.hybas_id}`, "csv", new Date()));
  });
}

function rerenderReportKeepingFocus(inputId: string): void {
  const before = getEl(inputId);
  const pos = before ? before.selectionStart : null;
  renderReport();
  const after = getEl(inputId);
  if (after) {
    after.focus();
    if (pos !== null) after.setSelectionRange(pos, pos);
  }
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// --- Country / continent fauna browser ---------------------------------------------------------

async function loadCountries(manifest: ReleaseManifest): Promise<void> {
  const card = getEl("country-card");
  const spec: any = (manifest.layers as any).countries;
  if (!card || !spec || !spec.path) {
    card?.classList.add("hidden");
    countriesArrived();
    return;
  }
  try {
    state.countries = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, spec.path), 8000);
    countriesArrived();
  } catch (_err) {
    countriesArrived();
    card.classList.add("hidden");
    return;
  }
  card.classList.remove("hidden");
  fillContinents();
  getEl("select-continent")?.addEventListener("change", () => renderCountryList());
  getEl("country-search")?.addEventListener("input", () => renderCountryList());
  getEl("fold-country")?.addEventListener("toggle", (e: any) => { if (e.target.open && (!speciesLiteDoc || onOpeningView())) renderCountryList(); }); // reads the strays, or every map's numbers, then
  bindCountryMulti();
  renderCountryList();
  // 2026-12-12: states and provinces (builds with states.json); the list works without them meanwhile.
  const stSpec: any = (manifest.layers as any).states;
  if (stSpec && stSpec.path) {
    try {
      const statesDoc = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, stSpec.path), 15000);
      state.places = mergePlaces(state.countries, statesDoc);
      placeCountCache = null; // 2026-12-19
      if (state.placeFilter) renderSpeciesKey();
      if (state.report && state.report.kind === "species") renderReport(); // an open species page gains its states
      const search: any = getEl("country-search");
      if (search) search.placeholder = "Find a country, state or province";
      renderCountryList();
    } catch (_err) {
      state.places = null;
    }
  }
}

// 2026-12-27: over all fishes the places count every map (allplaces.ts); a place opens its page of all fishes, /place
let allPlaces: ReturnType<typeof parsePlaceCounts> = null;
let allPlacesLoad: Promise<void> | null = null;

function loadAllPlaces(): Promise<void> {
  allPlacesLoad ??= fetchJsonWithTimeout("/place-counts.json", 15000).then((doc: any) => {
    allPlaces = parsePlaceCounts(doc);
    if (!allPlaces) throw new Error("no place counts");
    fillContinents();
  }).catch((err: any) => { allPlacesLoad = null; throw err; });
  return allPlacesLoad;
}

/** The places to browse and search: of every map over all fishes (null until they are read), else of the open map. */
const placesShown = (): any => (onOpeningView() ? allPlaces : placesDoc());

function fillContinents(): void {
  const sel = getEl("select-continent");
  if (!sel || !state.countries) return;
  const chosen = sel.value;
  const every = onOpeningView();
  const species = (code: string, own: any) => (!every ? own : allPlaces?.continents.find((c) => c.code === code)?.species_count);
  sel.innerHTML = `<option value="">All continents</option>` + (state.countries.continents || []).map((c: any) => {
    const n = species(c.code, c.species_count);
    return `<option value="${escapeHtml(c.code)}">${escapeHtml(CONTINENT_NAMES[c.code] || c.name)}${n === undefined ? "" : ` (${escapeHtml(Number(n).toLocaleString("en-US"))} species)`}</option>`;
  }).join("");
  sel.value = chosen;
}

/** Countries, plus states and provinces when this release has them. */
function placesDoc(): any {
  return state.places || state.countries;
}

function placeEntry(code: string): any {
  return ((placesDoc() && placesDoc().countries) || []).find((x: any) => x && x.code === code) || null;
}

// --- 2026-12-12: other maps' records on top of this one ("Also show records from") ---------------------

interface OverlayMap { id: string; title: string; colour: string; doi: string; manifest: any; sources: string[]; layers: string[]; placeReady: boolean; only?: string[]; names?: string[]; auto?: boolean } // only: the linked species alone (2026-12-31); auto: laid on by the link, not by its reader

/** Tick boxes under the map menu, one per other map; each ticked map shows its colour and records in view. */
function renderOverlayPicker(): void {
  renderFilterChips(); // 2026-12-20: each map shown on top is a chip
  const box = getEl("overlay-row");
  if (!box) return;
  const others = state.datasets.filter((d: any) => !state.dataset || d.id !== state.dataset.id);
  if (!others.length || !state.usingMapLibre) {
    box.classList.add("hidden");
    return;
  }
  box.classList.remove("hidden");
  const list = getEl("overlay-list");
  if (!list) return;
  list.innerHTML = others.map((d: any) => {
    const on = state.overlaySel.includes(d.id);
    const ov = state.overlays.get(d.id);
    const swatch = on && ov ? overlaySwatch(ov.colour, escapeHtml) : "";
    return `<li><label class="overlay-pick"><input type="checkbox" data-overlay="${escapeHtml(d.id)}"${on ? " checked" : ""} />
      ${swatch}<span>${escapeHtml(d.title || d.id)}</span> <span class="muted" data-overlay-count="${escapeHtml(d.id)}"></span></label></li>`;
  }).join("");
  list.querySelectorAll("[data-overlay]").forEach((el: any) => {
    el.addEventListener("change", () => void setOverlay(el.getAttribute("data-overlay"), Boolean(el.checked)));
  });
  const tryBox = getEl("overlay-try");
  if (tryBox && !tryBox.innerHTML) tryBox.innerHTML = overlayExamplesHtml(state.datasets.map((d: any) => String(d.id)), escapeHtml);
  const note = getEl("overlay-note");
  const notPlaced = state.overlaySel.filter((id) => state.overlays.get(id) && !state.overlays.get(id)!.placeReady);
  if (note) {
    note.textContent = state.placeFilter && notPlaced.length
      ? `${notPlaced.map((id) => state.overlays.get(id)!.title).join(", ")}: shown everywhere, not by place, until that map is rebuilt.`
      : state.overlaySel.length ? "Basin colors, species and reports stay with the map chosen above." : "";
  }
  updateOverlayCounts();
}

/** Add or remove one map's record layers. */
async function setOverlay(id: string, on: boolean, linked: { only: string[]; names: string[]; auto: boolean } | null = null): Promise<void> {
  const map = state.mapInstance;
  if (!map || !state.usingMapLibre) return;
  if (!on) {
    state.overlaySel = state.overlaySel.filter((x) => x !== id);
    const ov = state.overlays.get(id);
    if (ov) {
      for (const l of ov.layers) if (map.getLayer(l)) map.removeLayer(l);
      for (const s of ov.sources) if (map.getSource(s)) map.removeSource(s);
      state.overlays.delete(id);
    }
    recolourOverlays();
    renderOverlayPicker();
    scheduleUrlSync();
    return;
  }
  if (state.overlaySel.includes(id) || state.overlaySel.length >= MAX_OVERLAYS) return renderOverlayPicker();
  const d: any = state.datasets.find((x: any) => x.id === id);
  if (!d || (state.dataset && d.id === state.dataset.id)) return;
  state.overlaySel.push(id);
  let m: any = null;
  try {
    m = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, d.manifest_path), 10000);
  } catch (_err) {
    m = null;
  }
  if (!m || !m.layers || !m.layers.occurrences || !state.overlaySel.includes(id)) {
    state.overlaySel = state.overlaySel.filter((x) => x !== id);
    renderOverlayPicker();
    return;
  }
  const colour = overlayColour(state.overlaySel.indexOf(id));
  const ov: OverlayMap = { id, title: d.title || id, colour, doi: m.provenance?.gbif_doi || "", manifest: m, sources: [], layers: [],
    placeReady: ((m.layers.occurrence_point_fields || []) as string[]).includes("cc"), ...(linked || {}) };
  const before = map.getLayer("approved-circle") ? "approved-circle" : undefined;
  layerPartitions(m.layers.occurrences).forEach((part: any, i: number) => {
    const sid = `ov-${id}-${i}`;
    map.addSource(sid, { type: "vector", url: `pmtiles://${resolveDataUrl(state.publicDataUrl, part.path)}`,
      minzoom: part.min_zoom, maxzoom: part.max_zoom, ...(part.bounds ? { bounds: part.bounds } : {}), attribution: basinCredit(m.attribution) });
    ov.sources.push(sid);
    map.addLayer({ id: `${sid}-bins`, type: "circle", source: sid, "source-layer": "occurrence_bins",
      paint: { "circle-radius": BIN_RADIUS, "circle-color": "#ffffff", "circle-opacity": 0.55, "circle-stroke-color": colour,
               "circle-stroke-width": 1.8, "circle-stroke-opacity": 0.9 } }, before);
    map.addLayer({ id: `${sid}-records`, type: "circle", source: sid, "source-layer": "occurrences",
      paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 3.2, 13, 6], "circle-color": "#ffffff",
               "circle-stroke-color": colour, "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 8, 1.8, 13, 2.6] } }, before);
    const bySpecies: any = m.layers.species_bins; // 2026-12-31: the overview dots of single species, for the species of a link
    if (linked && bySpecies) {
      map.addLayer({ id: `${sid}-species`, type: "circle", source: sid, "source-layer": bySpecies.source_layer || "species_bins", maxzoom: (bySpecies.max_zoom ?? 8) + 1,
        layout: { visibility: "none" }, paint: { "circle-radius": BIN_RADIUS, "circle-color": "#ffffff", "circle-opacity": 0.8, "circle-stroke-color": colour, "circle-stroke-width": 2 } }, before);
      ov.layers.push(`${sid}-species`);
    }
    ov.layers.push(`${sid}-bins`, `${sid}-records`);
    map.on("click", `${sid}-records`, (e: any) => {
      if (onHostPoint(map, e)) return; // 2026-12-21: the host's marker takes the click
      const f = e.features && e.features[0];
      const lib = (window as any).maplibregl;
      if (!f || !lib) return;
      // A record of the current map at the same spot opens its own (fuller) popup: do not stack a second one.
      const own = state.mapLayerIds.occurrences.filter((l: string) => map.getLayer(l));
      if (own.length && map.queryRenderedFeatures(e.point, { layers: own }).length) return;
      new lib.Popup({ maxWidth: "280px" }).setLngLat(e.lngLat).setHTML(overlayPopupHtml(f.properties, ov, escapeHtml)).addTo(map);
    });
    map.on("mouseenter", `${sid}-records`, () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", `${sid}-records`, () => { map.getCanvas().style.cursor = ""; });
  });
  state.overlays.set(id, ov);
  syncMapFiltersAndLayers();
  applyOpacity();
  renderOverlayPicker();
  scheduleUrlSync();
}

/** 2026-12-31: a species list from a link reaches over several maps: the maps of the species that the open one does not have are
 *  laid over it with those species alone. A map the address asks for itself (ov=) is held to them too. */
async function overlayLinkedSpecies(v: ViewState): Promise<void> {
  const own = state.dataset ? String(state.dataset.id) : "default", asked = parseOverlayIds((v.overlays || []).join(","), own);
  const idx = linkElsewhere ? await loadSpeciesMaps() : null;
  const missing = (v.species || []).filter((k) => !state.rowByKey.has(String(k)));
  const named = (keys: string[]) => keys.map((k) => String(idx?.species?.[k]?.[0] || k));
  const ids = [...new Set([...asked, ...(linkElsewhere ? linkElsewhere.maps.map((m) => m.id) : [])])];
  const drawn = new Set<string>();
  for (const id of ids) {
    const here = idx ? linkedOn(idx, missing, id).filter((k) => !drawn.has(k)) : [];
    if (!here.length && !asked.includes(id)) continue;
    await setOverlay(id, true, here.length ? { only: here, names: named(here), auto: !asked.includes(id) } : null);
    if (state.overlays.get(id)) here.forEach((k) => drawn.add(k));
  }
  if (linkElsewhere) linkElsewhere.drawn = drawn.size;
}

/** Another selection: the maps that a link laid on go again, and those its reader asked for show all their records. */
function endLinkedOverlays(): void {
  for (const ov of [...state.overlays.values()] as OverlayMap[]) {
    if (!ov.only) continue;
    if (ov.auto) void setOverlay(ov.id, false);
    else { ov.only = undefined; ov.names = undefined; }
  }
}

/** What an overlaid map shows, in the dot key: the linked species by name, or its records. */
function overlayLabel(ov: OverlayMap, title: string): string {
  if (!ov.only) return `${title} (records)`;
  return ov.names && ov.names.length <= 3 ? `${ov.names.join(", ")} (${title})` : `${ov.only.length} linked species (${title})`;
}

/** Colours follow the order of the ticked maps, so removing one keeps the others distinct. */
function recolourOverlays(): void {
  const map = state.mapInstance;
  state.overlaySel.forEach((id, i) => {
    const ov = state.overlays.get(id);
    if (!ov) return;
    ov.colour = overlayColour(i);
    for (const l of ov.layers) if (map && map.getLayer(l)) map.setPaintProperty(l, "circle-stroke-color", ov.colour);
  });
}

/** Year, record and place filters for the overlaid maps (their species are not the current map's). */
function syncOverlayLayers(map: any, base: any[], placeExpr: any, recordFiltering: boolean, vis: string): void {
  for (const ov of state.overlays.values()) {
    const f = placeExpr && ov.placeReady ? [...base, placeExpr] : base;
    for (const l of ov.layers) {
      if (!map.getLayer(l)) continue;
      const bins = l.endsWith("-bins"), single = l.endsWith("-species");
      const linked = ov.only ? ["in", ["to-string", ["get", "speciesKey"]], ["literal", ov.only]] : null;
      map.setLayoutProperty(l, "visibility", bins || single ? (recordFiltering || single !== Boolean(linked) ? "none" : vis) : vis);
      // Overview dots carry counts only (as on the main map): only the place filter applies to them.
      if (single) map.setFilter(l, linked);
      else map.setFilter(l, bins ? (placeExpr && ov.placeReady ? placeExpr : null) : linked ? [...f, linked] : f);
    }
  }
}

function updateOverlayCounts(): void {
  const map = state.mapInstance;
  if (!map) return;
  for (const ov of state.overlays.values()) {
    const el = document.querySelector(`[data-overlay-count="${ov.id}"]`);
    if (!el) continue;
    const layers = ov.layers.filter((l: string) => map.getLayer(l));
    let n = 0;
    try {
      n = recordsInView(map.queryRenderedFeatures({ layers }));
    } catch (_err) {
      n = 0;
    }
    el.textContent = n ? `${n.toLocaleString("en-US")} in view` : "none in view";
  }
}

/** Can this release show these places alone? Record tiles need cc (and adm1 for states: builds from 2026-12-12). */
function placeFilterAvailable(codes: string[]): boolean {
  const layers: any = state.manifest ? (state.manifest as any).layers || {} : {};
  const fields: string[] = layers.occurrence_point_fields || [];
  if (!fields.includes("cc")) return false;
  return !codes.some((c) => isStateCode(c)) || (fields.includes("adm1") && Boolean(layers.states));
}

/** Show only (or fade around) the records of these places; fit the map to them when asked. */
function setPlaceFilter(codes: string[], mode: string, fit: boolean): void {
  const doc = placesDoc();
  const kept = resolveOverlap(parseCountryCodes(codes.join(",")), doc).codes;
  if (!kept.length || !placeFilterAvailable(kept)) {
    clearPlaceFilter();
    return;
  }
  const combined = doc ? combineCountries(doc, kept) : null;
  state.placeFilter = { codes: kept, mode: mode === "fade" ? "fade" : "only", bbox: combined ? combined.bbox : null };
  if (state.selection) buildKeyEntries(); // 2026-12-19: the place's species may get their own colours
  syncMapFiltersAndLayers();
  applyOpacity();
  renderPlaceBar();
  scheduleUrlSync();
  const bb = state.placeFilter.bbox;
  const map = state.mapInstance;
  if (fit && !(openedOnHostPoints && !state.viewReady) && map && Array.isArray(bb) && bb.length === 4) {
    const pad = bb[0] === bb[2] && bb[1] === bb[3] ? 0.5 : 0;
    const box: any = [[bb[0] - pad, bb[1] - pad], [bb[2] + pad, bb[3] + pad]];
    // 2026-12-25: a place as wide as Africa or the United States: not so far out that its dots are not drawn yet
    const least = placeMinZoom(kept, (state.manifest as any)?.layers?.place_bin_zooms);
    const cam = least ? map.cameraForBounds(box, { padding: 48, maxZoom: 9 }) : null;
    if (cam && cam.zoom < least + 0.05) map.easeTo({ center: middleOf(combined, kept) || cam.center, zoom: least + 0.05, duration: fitTime() });
    else map.fitBounds(box, { padding: 48, maxZoom: 9, duration: fitTime() });
  }
}

/** The middle of a wide place, each country by its records: a few in Hawaii or on an ocean's islands do not pull it out to sea. */
function middleOf(combined: any, codes: string[]): [number, number] | null {
  let lon = 0, lat = 0, sum = 0;
  const wide = (c: any) => Array.isArray(c?.bbox) && c.bbox[2] - c.bbox[0] > 60; // the United States; Russia and Fiji cross the date line
  const states = (code: string) => ((placesDoc() && placesDoc().countries) || []).filter((x: any) => x && x.kind === "state" && x.country === code && !wide(x));
  const parts = (combined ? codes : []).flatMap((code) => { const c = placeEntry(code); const own = wide(c) ? states(code) : []; return own.length ? own : [c]; });
  for (const c of parts) {
    const n = Number(c?.occurrence_count) || 0;
    if (!n || !Array.isArray(c.bbox)) continue;
    lon += n * (c.bbox[0] + c.bbox[2]) / 2; lat += n * (c.bbox[1] + c.bbox[3]) / 2; sum += n;
  }
  return sum ? [lon / sum, lat / sum] : null;
}

function clearPlaceFilter(): void {
  if (!state.placeFilter) return;
  state.placeFilter = null;
  if (state.selection) buildKeyEntries();
  syncMapFiltersAndLayers();
  applyOpacity();
  renderPlaceBar();
  scheduleUrlSync();
}

/** 2026-12-19: the place or places of the place filter, by name. */
function placeFilterPlaces(): string {
  const pf = state.placeFilter;
  return pf ? regionNamed(pf.codes, placesDoc()) || countriesTitle(pf.codes.map((c) => placeName(c)), 3) : "";
}

function placeFilterText(): string {
  const pf = state.placeFilter;
  if (!pf) return "";
  const names = regionInSentence(regionNamed(pf.codes, placesDoc())) || countriesTitle(pf.codes.map((c) => placeInSentence(placeName(c))), 3);
  return pf.mode === "fade" ? `records in ${names} highlighted` : `records in ${names} only`;
}

/** The place filter changed: the taxon card's counts, the overlay picker and the chips follow. */
function renderPlaceBar(): void {
  if (state.selection) renderSpeciesKey(); // 2026-12-19: the taxon card counts the place's records (or the map's again)
  renderOverlayPicker(); // also redraws the chips
}

/** 2026-12-20: the release's own year span (the year filter's default). */
let releaseYears: [number, number] = [1900, new Date().getFullYear()];
/** 2026-12-20: an embed shows chips only for what its viewer changed: the chips it opened with are left out. */
let chipBaseline: Set<string> | null = null;

/** The legend entry in focus, by name and colour, for its chip. */
function focusChipInfo(): { label: string; swatch?: string } | null {
  const v = focusedValue();
  if (v === null) return null;
  const metric: any = metricById(state.selectedMetric);
  if (metric.id === "env_ecoregion") return { label: feowName(v) || `Ecoregion ${v}`, swatch: ECOREGION_COLOURS[v % ECOREGION_COLOURS.length] };
  const el = document.querySelector(`#hud-legend [data-lfocus="${v}"]`);
  const sw: any = el && el.querySelector(".legend-swatch");
  return { label: (el && el.textContent ? el.textContent.trim() : "") || metric.label, swatch: sw ? sw.style.background : undefined };
}

function allFilterChips(): FilterChip[] {
  const pf = state.placeFilter;
  return buildFilterChips({
    taxon: !embedMode && state.selection ? (state.selection as any).label : null,
    species: state.selectedSpecies || "",
    place: pf ? { names: placeFilterPlaces(), mode: pf.mode === "fade" ? "fade" : "only" } : null,
    years: { min: state.minYear, max: state.maxYear, defaultMin: releaseYears[0], defaultMax: releaseYears[1] },
    records: state.recordFilters,
    livebearers: livebearersHidden(),
    focus: focusChipInfo(),
    reference: !embedMode && state.pinned ? { name: state.pinned.name || `Basin ${state.pinned.id}` } : null,
    overlays: state.overlaySel.map((id) => state.overlays.get(id)).filter(Boolean).map((o: any) => ({ id: o.id, title: o.title, colour: o.colour })),
  });
}

function currentFilterChips(): FilterChip[] {
  const chips = allFilterChips();
  if (!embedMode) return chips;
  if (embedCompact) return [];
  return chipBaseline ? chips.filter((c) => !chipBaseline!.has(chipKey(c))) : [];
}

// --- 2026-12-22: "Reset": back to how the map looked before the visitor's first action (full site only) ---------------

let resetTo: { look: ViewSnapshot; chips: Set<string>; trace: string; spread: boolean; fade: boolean; dots: string } | null = null;
let resetting = false;

const traceId = () => (state.trace && state.trace.kind ? `${state.trace.kind}:${state.trace.level}:${state.trace.id}` : "");

/** Note how the map looks as the visitor first touches anything: a shared link's own colours and filters are kept. */
function watchFirstAction(): void {
  if (embedMode) return;
  const note = () => {
    if (!state.viewReady || resetTo) return;
    const look = captureSnapshot();
    if (!look) return;
    resetTo = { look, chips: new Set(allFilterChips().map(chipKey)), trace: traceId(), spread: Boolean(state.spread.on), fade: Boolean(fadeKind()), dots: dotChoice() };
    for (const type of ["pointerdown", "keydown"]) document.removeEventListener(type, note, true);
  };
  for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, note, true);
}

function resetWanted(): boolean {
  if (!resetTo || resetting) return false;
  const now = captureSnapshot();
  return Boolean(now && lookChanged(resetTo.look, now)) || (traceId() !== "" && traceId() !== resetTo.trace) || (Boolean(state.spread.on) && !resetTo.spread)
    || Boolean(fadeKind()) !== resetTo.fade || dotChoice() !== resetTo.dots
    || allFilterChips().some((c) => c.removable && !resetTo!.chips.has(chipKey(c)));
}

async function resetMap(): Promise<void> {
  const to = resetTo;
  if (!to || resetting) return;
  resetting = true;
  renderFilterChips(); // the button goes at once
  fadeOthers = to.fade;
  try {
    stopPlayback();
    if (state.spread.on && !to.spread) setSpread(false);
    if (traceId() && traceId() !== to.trace) clearTrace();
    for (const c of allFilterChips()) if (c.removable && !to.chips.has(chipKey(c))) removeFilterChip(c.id);
    const { camera: _camera, dataset: _dataset, ...look } = to.look; // the place stays as it is
    await restoreSnapshot(look as ViewSnapshot);
    if (dotChoice() !== to.dots) setDotMode(to.dots);
    syncMapFiltersAndLayers(); // 2026-12-23: the fade too, when nothing else had changed
  } finally {
    resetting = false;
    renderFilterChips();
    scheduleUrlSync();
  }
}

/** Years or another record filter is set: the overview dots, which stand for all records, step aside. */
function recordsFiltered(): boolean {
  return state.minYear > releaseYears[0] || state.maxYear < releaseYears[1] || recordFilterClauses(state.recordFilters).length > 0;
}

/** The zoom from which single records are drawn. */
const recordsFromZoom = (): number => Number((state.manifest?.layers as any)?.occurrence_bins_max_zoom ?? 8) + 1;

/** 2026-12-25: filtered records are asked for, and this zoom draws none: say so, and offer the way there. */
function filteredTooFarOut(): boolean {
  const map = state.mapInstance;
  return Boolean(state.usingMapLibre && map && state.showOccurrences && recordsFiltered() && map.getZoom() < recordsFromZoom());
}

/** 2026-12-20: the chip strip over the map (it took the place bar's spot and replaced it). */
function renderFilterChips(): void {
  const bar = getEl("place-bar");
  if (!bar) return;
  const chips = currentFilterChips();
  const pf = state.placeFilter;
  const map = state.mapInstance;
  const minZ = pf ? placeMinZoom(pf.codes, (state.manifest as any)?.layers?.place_bin_zooms) : 0;
  const zoomIn = Boolean(chips.some((c) => c.id === "place") && pf && pf.mode === "only" && map && map.getZoom() < minZ);
  const about = !embedMode && state.keyEntries.length > 0 && window.matchMedia(`(max-width: ${SHEET_MAX_WIDTH}px)`).matches // phones: its card is off the map
    ? `<button type="button" class="fc-time" data-chip-act="about">${selectedRows().length === 1 ? "About this species" : "About these species"}</button>` : "";
  const toLake = pickedLake ? `<a class="fc-time" href="${escapeHtml(pickedLake.url)}">← ${escapeHtml(pickedLake.name)}</a>` : "";
  const extra = toLake + about + (zoomIn ? `<button type="button" class="link-btn fc-zoom" data-chip-act="zoomplace">Zoom in to see the records</button>`
    : filteredTooFarOut() ? `<button type="button" class="fc-time" data-chip-act="zoomrecords" title="Filters work on single records, which are drawn from zoom ${recordsFromZoom()}">Zoom in to see these records</button>` : "")
    + (timePillWanted() ? `<button type="button" class="fc-time" data-chip-act="time" title="Color basins by the year this was first recorded there, and play it forward">▶ Through time</button>` : "")
    + (resetWanted() ? `<button type="button" class="fc-reset" data-chip-act="reset" title="Undo the colors, layers, filters and tracing you added. The map stays at this place.">↺ Reset map</button>` : "");
  const html = chipsHtml(chips, extra);
  bar.classList.toggle("hidden", !html);
  document.body.classList.toggle("embed-place", embedMode && Boolean(html)); // 2026-12-19: the tour caption goes below it
  if (bar.innerHTML !== html) bar.innerHTML = html;
  if (html) placeBarBelowTools();
  // 2026-12-20: "No records in view · Back to the records" goes below the chips (and the time strip), not over them
  positionTimeStrip();
  if (embedMode) requestAnimationFrame(() => document.body.style.setProperty("--place-bar-h", `${bar.offsetHeight}px`));
}

/** Keep the chip strip just under the map's tool buttons, however many rows they wrap into (2026-12-12: on a phone
 * the fourth button wraps to a second row and the bar covered it). */
function placeBarBelowTools(): void {
  const bar: any = getEl("place-bar");
  if (!bar) return;
  if (embedMode) { bar.style.top = ""; return; } // 2026-12-19: an embed places it under its bar (styles.css)
  const below = toolsBottomPx(bar);
  if (below > 0) bar.style.top = `${Math.max(8, Math.round(below + 8))}px`;
}

/** The bottom of the map's tool buttons, in px from the top of `el`'s positioned parent (0 when unknown). */
function toolsBottomPx(el: any): number {
  const tools: any = document.querySelector(".map-tools");
  const host: any = el && el.offsetParent;
  if (!tools || !host) return 0;
  const visible = [...tools.querySelectorAll("button, a")].filter((b: any) => b.offsetParent);
  if (!visible.length) return 0;
  return Math.max(...visible.map((b: any) => b.getBoundingClientRect().bottom)) - host.getBoundingClientRect().top;
}

function updatePlaceZoomHint(): void {
  if (state.placeFilter || recordsFiltered()) { renderFilterChips(); renderDotKey(); }
}

function openFiltersCard(): void {
  if (embedMode) return;
  revealPanel("left");
  const card = getEl("filters-card");
  if (card) card.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function removeFilterChip(id: string): void {
  if (id === "taxon") applySelection(null);
  else if (id === "species") {
    state.selectedSpecies = "";
    const sel: any = getEl("filter-species");
    if (sel) sel.value = "";
    syncMapFiltersAndLayers();
  } else if (id === "place") clearPlaceFilter();
  else if (id === "years") {
    [state.minYear, state.maxYear] = releaseYears;
    const a: any = getEl("filter-year-min");
    const b: any = getEl("filter-year-max");
    if (a) a.value = String(state.minYear);
    if (b) b.value = String(state.maxYear);
    syncMapFiltersAndLayers();
  } else if (id.startsWith("record:")) {
    state.recordFilters = withoutRecordFilter(state.recordFilters, id.slice(7));
    renderRecordFilters();
    syncMapFiltersAndLayers();
  } else if (id === "livebearers") setLivebearersHidden(false);
  else if (id === "focus") setLegendFocus(null);
  else if (id === "reference") togglePin(true);
  else if (id.startsWith("overlay:")) void setOverlay(id.slice(8), false);
  scheduleUrlSync();
}

function bindPlaceBar(): void {
  const bar = getEl("place-bar");
  bar?.addEventListener("click", (e: any) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const rm = btn.getAttribute("data-chip-remove");
    if (rm) {
      removeFilterChip(rm);
      return;
    }
    const act = btn.getAttribute("data-chip-act");
    const pf = state.placeFilter;
    if (act === "about") raiseDetails();
    else if (act === "reset") void resetMap();
    else if (act === "all") {
      for (const c of currentFilterChips()) if (c.removable) removeFilterChip(c.id);
    } else if (act === "place" && pf) setPlaceFilter(pf.codes, pf.mode === "fade" ? "only" : "fade", false);
    else if (act === "zoomplace" && pf) setPlaceFilter(pf.codes, pf.mode, true);
    else if (act === "zoomrecords") state.mapInstance?.easeTo({ zoom: recordsFromZoom() + 0.05 });
    else if (act === "time") void startSpread(0).then(() => { if (state.spread.on && !state.spread.playing) toggleSpreadPlay(); });
    else if (act === "focus") document.body.classList.remove("embed-hud-folded");
    else if (act === "reference" && state.pinned) {
      // another basin open: its report compares the two; else open the reference basin itself
      if (state.report && state.report.kind === "basin" && String(state.report.props.hybas_id) !== state.pinned.id) {
        openBasinReport(); // also when the report is open already: go to its comparison
        setTimeout(() => {
          const h = [...(getEl("report-body")?.querySelectorAll("h3") || [])].find((x: any) => /^compared with/i.test(x.textContent.trim())) as any;
          h?.scrollIntoView({ block: "start", behavior: "smooth" });
        }, 250);
      } else void openBasinById(state.pinned.id, state.pinned.level, state.pinned.name);
    }
    else if (act === "taxon") {
      revealPanel("right");
      (getEl("taxon-search") as any)?.focus();
    } else if (act === "overlay" || act?.startsWith("overlay:")) {
      if (!embedMode) revealPanel("left");
      openFolds(getEl("overlay-row"));
      getEl("overlay-row")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } else if (act) openFiltersCard();
  });
}

/** "Texas" (or "Texas (United States)" with the country), or the country's name. */
function placeName(code: string, withCountry = false): string {
  const lang = navigator.language || "en";
  if (isStateCode(code)) {
    const e = placeEntry(code) || allPlaces?.countries.find((x) => x.code === code);
    if (!e) return code;
    return withCountry ? `${e.name} (${countryName(e.country, lang)})` : e.name;
  }
  return countryName(code, lang);
}

/** 2026-12-12: "Select several countries": ticks in the list, a bar with the count and a combined report. */
function bindCountryMulti(): void {
  const toggle: any = getEl("country-multi");
  if (!toggle) return;
  toggle.addEventListener("change", () => {
    state.countryMulti = Boolean(toggle.checked);
    renderCountryList();
  });
  getEl("country-multi-report")?.addEventListener("click", () => {
    if (onOpeningView()) { if (state.countrySel.length) window.location.assign(placeUrl(state.countrySel)); }
    else if (state.countrySel.length === 1) openCountryReport(state.countrySel[0]);
    else if (state.countrySel.length > 1) openCountriesReport(state.countrySel);
  });
  getEl("country-multi-clear")?.addEventListener("click", () => {
    state.countrySel = [];
    renderCountryList();
  });
  getEl("country-multi-all")?.addEventListener("click", () => {
    const continent = getEl("select-continent")?.value || "";
    const q = getEl("country-search")?.value || "";
    for (const c of browsePlaces(placesShown(), continent, q, (code: string) => countryName(code, navigator.language || "en"))) {
      if (state.countrySel.length >= 30) break;
      if (!state.countrySel.includes(c.code)) state.countrySel.push(c.code);
    }
    renderCountryList();
  });
}

function updateCountryMultiBar(): void {
  const bar = getEl("country-multi-bar");
  if (!bar) return;
  bar.classList.toggle("hidden", !state.countryMulti);
  const n = state.countrySel.length;
  const names = state.countrySel.map((c) => placeName(c));
  const count = getEl("country-multi-count");
  if (count) count.textContent = n ? `${n} selected: ${countriesTitle(names, 3)}` : (state.places ? "Tick countries, or search for states and provinces and tick them." : "Tick countries to see them together.");
  const btn: any = getEl("country-multi-report");
  if (btn) {
    btn.disabled = n === 0;
    btn.textContent = onOpeningView() ? "See their fishes" : n > 1 ? "Combined report" : isStateCode(state.countrySel[0] || "") ? "State report" : "Country report";
  }
  const clear: any = getEl("country-multi-clear");
  if (clear) clear.disabled = n === 0;
}

function renderCountryList(): void {
  const list = getEl("country-list");
  if (!list || !state.countries) return;
  const continent = getEl("select-continent")?.value || "";
  const q = getEl("country-search")?.value || "";
  const every = onOpeningView();
  if (every && !allPlaces) {
    const say = getEl("country-note");
    list.innerHTML = "";
    if (say) say.textContent = "Loading the countries…";
    if ((list as any).offsetParent) void loadAllPlaces().then(renderCountryList, () => { if (say && onOpeningView()) say.textContent = "The countries could not be loaded. Close and open this list to try again."; });
    return;
  }
  const rows = browsePlaces(placesShown(), continent, q, (code: string) => countryName(code, navigator.language || "en"));
  const shown = rows.slice(0, 60);
  // without the strays its report leaves out (placedoubt.ts), once the file that knows them is in
  if (!every && !speciesLiteDoc && (list as any).offsetParent) void loadSpeciesLite().then((doc) => { if (doc) renderCountryList(); });
  const kept = (c: any) => every ? Number(c.species_count).toLocaleString("en-US") : Number(c.species_count) - (speciesLiteDoc ? doubtfulInPlace(c.species || [], c.kind === "state" ? c.country : c.code, speciesLiteDoc,
    state.spread.doc ? introducedShare(state.spread.doc, c.kind === "state" ? c.country : c.code) : undefined, state.spread.doc ? regionsHere(state.spread.doc, c.kind === "state" ? c.country : c.code) : undefined, state.spread.doc ? againIn(state.spread.doc, c.kind === "state" ? c.country : c.code) : undefined).size : 0);
  const counts = (c: any) => `<span class="muted">${escapeHtml(kept(c))} sp · ${escapeHtml(Number(c.occurrence_count).toLocaleString("en-US"))} rec</span>`;
  const label = (c: any) => c.kind === "state"
    ? `<span>${escapeHtml(c.name)} <small class="muted">${escapeHtml(c.type || "State")} · ${escapeHtml(c.countryName)}</small></span>`
    : `<span>${escapeHtml(c.name)}</span>`;
  list.innerHTML = shown
    .map((c: any) => state.countryMulti
      ? `<li><label class="country-row country-pick"><input type="checkbox" data-pick="${escapeHtml(c.code)}"${state.countrySel.includes(c.code) ? " checked" : ""} />
          ${label(c)}${counts(c)}</label></li>`
      : every ? `<li><a class="country-row" href="${escapeHtml(placeUrl([c.code]))}">${label(c)}${counts(c)}</a></li>`
      : `<li><button type="button" class="country-row" data-code="${escapeHtml(c.code)}">
        ${label(c)}${counts(c)}</button></li>`)
    .join("") || `<li class="muted-note">No ${state.places ? "places" : "countries"} match.</li>`;
  list.querySelectorAll("[data-pick]").forEach((box: any) => {
    box.addEventListener("change", () => {
      const code = box.getAttribute("data-pick");
      state.countrySel = state.countrySel.filter((x) => x !== code);
      if (box.checked && state.countrySel.length < 30) state.countrySel.push(code);
      if (box.checked && !state.countrySel.includes(code)) box.checked = false; // the limit of 30
      updateCountryMultiBar();
    });
  });
  updateCountryMultiBar();
  const note = getEl("country-note");
  const which = every ? "Species and records of fishes over all maps. " : state.datasets.length > 1 && state.dataset ? `Species and records on the ${shortTitle(String(state.dataset.title))} map. ` : "";
  if (note) note.textContent = which + (rows.length > shown.length ? `Showing ${shown.length} of ${rows.length}; type to find others.`
    : state.places && !q ? "Type a state or province name to find it, or open a country for its list." : "");
  list.querySelectorAll("button.country-row").forEach((btn: any) => {
    btn.addEventListener("click", () => openCountryReport(btn.getAttribute("data-code")));
  });
}

// --- 2026-12-11: species page ------------------------------------------------------------------------

/** The printable "Full report" of a species page. */
function buildSpeciesFullReport(r: any, manifest: any, today: string, doi: string, mapImage: string, scope: string[]): FullReport {
  const row = r.row;
  const countries = speciesCountries(row.key);
  scope.push(`All GBIF records of ${row.name} (accepted name and synonyms, as matched by ${state.keyType === "col" ? "the Catalogue of Life" : "the GBIF Backbone"}) in release ${manifest.current_version}.`);
  scope.push("Map: the species' records, fitted to where they were made; basin colors show the map's current choice.");
  const doc = r.basinsDoc;
  const brows: any[] = doc && doc.species ? doc.species[String(row.key)] || [] : [];
  const info: any = doc && doc.basin_info ? doc.basin_info : {};
  nameBasinInfo(basinNames, info);
  const lvl = Number(doc && doc.level ? doc.level : 6);
  const basins = [...brows].sort((a, b) => b[2] - a[2] || String(a[0]).localeCompare(String(b[0])));
  const label = (hid: string) => {
    const inf = info[hid];
    const country = inf && inf[1] && inf[1] !== "unknown" ? countryName(String(inf[1]), "en") : "";
    return [inf && inf[0] ? inf[0] : `Basin ${hid}`, country].filter(Boolean).join(" · ");
  };
  const habitat: any[] = [];
  const pdoc = r.profileDoc;
  if (pdoc) {
    for (const p of profileRows(pdoc, row.key, profileDefs(), profileConv)) {
      const tight = ["°C", "°", "%"].includes(String(p.unit || ""));
      const f = (v: number) => `${(Math.round(v * 10) / 10).toLocaleString("en-US")}${p.unit ? `${tight ? "" : " "}${p.unit}` : ""}`;
      habitat.push({ label: p.label, display: `median ${f(p.q[3])}`, note: `middle half of its basins ${f(p.q[2])} to ${f(p.q[4])}; range ${f(p.q[0])} to ${f(p.q[6])}` });
    }
    for (const c of (r.classes || []) as ClassRow[]) {
      habitat.push({ label: c.label, display: `${c.shares[0].name} (${sharePc(c.shares[0].n, c.basins)} of its basins)`,
        note: c.shares.slice(1, 5).map((x) => `${x.name} ${sharePc(x.n, c.basins)}`).join(", ") });
    }
  }
  const links = speciesLinks(row, state.keyType, state.speciesGroup).map((l: any) => `${l.label}: ${l.url}`);
  // 2026-12-13: synonyms, relatives in this map, introduced-country listings, links to basin reports, flagged
  // far-off records, the climate of the basin with most records, and a few credited photos.
  const syn = speciesSynonyms(row.key);
  const rel = relativesLine(row);
  if (rel) scope.push(rel);
  const far = farCountFor(manifest, row.name);
  if (far) scope.push(`${far.toLocaleString("en-US")} of its records lie far from its other records: they are flagged, hidden on the map by default, and left out of the country and state counts.`);
  const griis = state.griis ? griisPlaces(state.griis, row.key) : [];
  const griisBy = new Map(griis.map((g) => [g.country, g]));
  const recorded = new Set(countries.map((c) => String(c.code).toUpperCase()));
  const griisOnly = griis.filter((g) => !recorded.has(g.country));
  const shardRel = (hid: string) => {
    const full = basinShardPath(manifest, hid);
    const m = /^\/?releases\/[^/]+\/([a-z0-9_]+\/[0-9]{6,12}\.json)$/.exec(full);
    return m ? m[1] : "";
  };
  const basinLink = (hid: string) => {
    const shard = shardRel(hid);
    return shard ? reportLink(siteHome(), { dataset: state.dataset ? state.dataset.id : "default",
      report: "basin", level: String(lvl).padStart(2, "0"), basin: hid, shard }) : undefined;
  };
  // 2026-12-13: the species panel's picture: range bars across its basins and the median month by month
  let profileHtml = "", profileTitle = "";
  let climateHtml = "", climateSource = "", climateTitle = "";
  const prow = pdoc ? profileRows(pdoc, row.key, profileDefs(), profileConv) : [];
  const nb = pdoc ? basinCount(pdoc, row.key) : 0;
  const months = pdoc ? profileMonths(pdoc, row.key) : null;
  const plevel = (manifest.layers as any)?.profiles ? levelLabel(Number((manifest.layers as any).profiles.level)).toLowerCase() : "";
  const kept: SpeciesProfile | null = r.profile || null;
  const setLine = kept?.judged ? `<p class="meta"><strong>Records used: ${escapeHtml(PROFILE_SETS.find((x) => x.id === kept.set)!.name.toLowerCase())}.</strong> ${escapeHtml(PROFILE_SETS.find((x) => x.id === kept.set)!.about)}${leftText(kept.judged.uses, kept.set) ? ` Left out: ${escapeHtml(leftText(kept.judged.uses, kept.set))}. ${escapeHtml(kept.judged.uses.filter((b) => b.standing === "doubtful" && !kept.used!.has(b.id)).slice(0, 6).map((b) => `${useBasinName(kept.judged!, b.id)}${b.country ? ` (${countryName(b.country, "en")})` : ""}`).join("; "))}` : ""}</p>` : "";
  if (prow.length) {
    profileTitle = `Where it has been recorded: conditions (${nb} basin${nb === 1 ? "" : "s"})`;
    profileHtml = `${setLine}${nb < 5 ? `<p class="meta">Only ${escapeHtml(nb)} basin${nb === 1 ? "" : "s"}: treat these ranges with care.</p>` : ""}
      ${prow.map((pr) => profileBarHtml(pr, escapeHtml, null)).join("")}
      ${((r.classes || []) as ClassRow[]).map((c) => classRowHtml(c, escapeHtml)).join("")}
      <p class="meta">${escapeHtml(PROFILE_ABOUT)} Source: BasinATLAS v1.0${plevel ? `, ${escapeHtml(plevel)}` : ""}, CC BY 4.0.</p>`;
  }
  const waterBlock = waterHtml(r.water || null, escapeHtml); // 2026-12-24
  if (waterBlock) { profileHtml = `${waterBlock}${profileHtml}`; profileTitle ||= "Water it is reported from"; }
  const mm = months ? { air_temp_c: months.t || [], precip_mm: months.p || [] } : null;
  const mchart = mm ? climateChartSvg(mm, 520, 220) : "";
  const top = r.topBasin;
  if (mm && mchart) {
    climateTitle = `Climate through the year: median of ${kept?.judged && kept.set !== "all" ? `${nb} ${kept.set === "native" ? "native" : "checked"}` : `its ${nb}`} basin${nb === 1 ? "" : "s"}`;
    const pooled = bothSides(row);
    climateHtml = `${pooled ? `<p class="meta">${BOTH_SIDES}</p>` : seasonsLine(mm, true)}${mchart}<p class="legend-line"><span class="legend-swatch" style="background:#93c5fd"></span>Precipitation (mm per month)
         <span class="legend-swatch" style="background:#dc2626;border-radius:50%"></span>Mean air temperature (°C)</p>
         ${monthlyTableHtml(mm, escapeHtml, false)}${pooled ? "" : seasonSummaryHtml(mm)}`;
    climateSource = `Each month: the median across the basins where it has been recorded, each basin counted once. ${CLIMATE_SOURCE}. ${CLIMATE_ABOUT}`;
  } else if (top && top.env && top.env.monthly) {
    const chart = climateChartSvg(top.env.monthly, 520, 220);
    if (chart) {
      climateTitle = `Climate through the year in ${label(String(top.hid))}`;
      climateHtml = `${seasonsLine(top.env.monthly)}${chart}<p class="legend-line"><span class="legend-swatch" style="background:#93c5fd"></span>Precipitation (mm per month)
         <span class="legend-swatch" style="background:#dc2626;border-radius:50%"></span>Mean air temperature (°C)</p>
         ${monthlyTableHtml(top.env.monthly, escapeHtml)}${seasonSummaryHtml(top.env.monthly)}`;
      climateSource = `The basin with the most records of ${row.name} (${Number(top.count).toLocaleString("en-US")} of ${Number(row.occurrence_count || 0).toLocaleString("en-US")}); other basins may differ, see the habitat readings for the spread across all its basins. ${CLIMATE_SOURCE}. ${CLIMATE_ABOUT}`;
    }
  }
  // 2026-12-13: USGS HUC-8 of US basins (only when some listed basin has one)
  const hd = r.hucDocs;
  const hucAny = hd ? basins.slice(0, 300).some((b) => hucEntries(hd.cw, hd.units, String(b[0])).length) : false;
  const hucOf = hucAny ? (hid: string) => hucEntries(hd.cw, hd.units, hid) : null;
  const photos = (r.photos || []).slice(0, 3).map((ph: any) => ({ src: ph.thumb, link: ph.link, credit: ph.creator || ph.rightsHolder || "",
    licence: ph.licence ? ph.licence.name : "", source: ph.dataset || "" }));
  return {
    kind: "species", title: row.name, subtitle: [row.authorship || "", row.family || "", row.iucn ? `IUCN ${row.iucn}` : ""].filter(Boolean).join(" · "),
    generated: today, release: manifest.current_version, doi, link: reportPageLink(), mapImage,
    mapCaption: `${row.name}: GBIF records in release ${manifest.current_version}.`,
    metrics: [
      { label: "Records", value: Number(row.occurrence_count || 0).toLocaleString("en-US") },
      { label: "Basins", value: Number(row.basin_count || brows.length || 0).toLocaleString("en-US") },
      { label: "Countries", value: String(countries.length || "–") },
      { label: "Years", value: row.first_year ? `${row.first_year}–${row.last_year || row.first_year}` : "undated" },
    ],
    profileHtml, profileTitle,
    taxonomy: taxonomyRows(row).map((t) => ({ rank: t.rank, name: t.name, note: t.note, italic: Boolean(t.italic) })),
    taxonomySource: taxonomySource(),
    // 2026-12-14: BHL pages for the accepted name and its synonyms (old literature often uses an old name)
    literature: [row.name, ...syn.slice(0, 8)].map((n: string) => ({ name: String(n), url: bhlNameUrl(String(n)) })).filter((l: any) => l.url),
    // 2026-12-14: where the name was first published (Catalogue of Life)
    originalDescription: r.publishedIn && (publishedInText(r.publishedIn) || publishedInUrl(r.publishedIn))
      ? { text: publishedInText(r.publishedIn), url: publishedInUrl(r.publishedIn) } : undefined,
    aka: syn.length ? `Also known as ${syn.slice(0, 8).join(", ")}${syn.length > 8 ? ` and ${syn.length - 8} more` : ""} (synonyms in this map's taxonomy; their records are counted here).` : "",
    scope, species: [], climateHtml, climateSource, climateTitle,
    photos, photosNote: photos.length ? "From GBIF records of this species with photos today (not only those in this map's snapshot), each under its own license; open a photo for its record. Photos belong to their creators and publishers." : "",
    habitat, context: [], appendix: null, includeAppendix: false,
    tables: [
      { title: `Countries (${countries.length})`, columns: ["Country", "Records", ...(state.griis ? ["GRIIS"] : [])],
        rows: countries.map((c) => [c.name, c.count.toLocaleString("en-US"), ...(state.griis ? [griisWord(griisBy.get(String(c.code).toUpperCase()))] : [])]),
        note: state.griis ? `GRIIS: the country's checklist of introduced species lists it (“invasive” where it says so). That is a country-level listing: it does not say which basins.${griisOnly.length
          ? ` Also listed as introduced in ${griisOnly.map((g) => `${ccName(g.country)}${g.invasive ? " (invasive)" : ""}`).join(", ")}, with no records there in this map.` : ""}` : undefined },
      ...speciesStatesTable(row.key),
      ...coRecordedTables(r.cooccur, row),
      ...gbifReportTables(r.gbifReport, row),
      { title: `Basins with records (${basins.length})`, columns: ["Basin", "HYBAS_ID", ...(hucOf ? ["USGS HUC-8"] : []), "Records", "First year", "Stated introduced"],
        textColumns: hucOf ? 3 : 1,
        rows: basins.slice(0, 300).map((b) => [label(String(b[0])), String(b[0]), ...(hucOf ? [hucCell(hucOf(String(b[0])))] : []), Number(b[2]).toLocaleString("en-US"), b[1] ? String(b[1]) : "–", b[3] ? String(b[3]) : ""]),
        links: basins.slice(0, 300).map((b) => basinLink(String(b[0]))),
        note: `${levelLabel(lvl)}. Each basin name opens its basin report. “Stated introduced”: records whose publisher says the species was introduced there.${hucOf ? " USGS HUC-8: the watershed holding most of the basin (+n: it overlaps n more); a cross-reference only." : ""}${basins.length > 300 ? ` The ${basins.length - 300} basins with fewest records are left out here; the species page's CSV lists all.` : ""}` },
    ],
    sources: reportSources(manifest).concat(links.length ? [`Reference pages: ${links.join("; ")}`] : [],
      hucOf ? [`Watersheds: ${HUC_SOURCE} Shown as a cross-reference only.`] : []),
    notes: [
      "Records show where people have recorded and published data to GBIF, not the species' full range; absence of records is not absence of the species.",
      "Habitat readings are BasinATLAS values of the basins with records (medians and spread across basins), not measurements at the record sites.",
      "Basin names: HydroBASINS names few basins, so most are labeled by their Pfafstetter code, with the country holding most of their records.",
    ],
  };
}

/** A species name that opens its species page (plain italics when the map has no row for it). */
/** 2026-12-13: the species' synonyms in this map's name list. */
function speciesSynonyms(key: any): string[] {
  const out = new Set<string>();
  for (const e of state.taxonEntries || []) {
    if (e.kind === "synonym" && Array.isArray(e.speciesKeys) && e.speciesKeys.length === 1 && String(e.speciesKeys[0]) === String(key) && e.label) out.add(String(e.label));
  }
  return [...out].sort((a, b) => a.localeCompare(b));
}

/** 2026-12-13: "One of 14 Epiplatys species and 230 Nothobranchiidae species with records in this map." */
function relativesLine(row: any): string {
  let genus = 0, family = 0;
  const g = String(row.genus || String(row.name || "").split(" ")[0] || "");
  for (const x of state.rowByKey.values()) {
    if (!Number(x.occurrence_count || 0)) continue;
    if (g && String(x.genus || String(x.name || "").split(" ")[0]) === g) genus++;
    if (row.family && x.family === row.family) family++;
  }
  const parts = [genus ? `${genus.toLocaleString("en-US")} ${g} species` : "", family && row.family ? `${family.toLocaleString("en-US")} ${row.family} species` : ""].filter(Boolean);
  return parts.length ? `One of ${parts.join(" and ")} with records in this map.` : "";
}

/** 2026-12-13: flagged far-off records of a species, when the build summary lists it (its 25 largest). */
function farCountFor(manifest: any, name: string): number {
  const list = manifest && manifest.counts && Array.isArray(manifest.counts.far_records_species) ? manifest.counts.far_records_species : [];
  const hit = list.find((x: any) => Array.isArray(x) && x[0] === name);
  return hit ? Number(hit[1]) || 0 : 0;
}

/** 2026-12-13: species report tables from GBIF today: type specimens and records by decade. */
function gbifReportTables(gr: any, row: any): any[] {
  if (!gr) return [];
  const out: any[] = [];
  const today = isoDate(new Date());
  if (gr.types.length) {
    out.push({ title: `Type specimens on GBIF (${gr.types.length})`, columns: ["Type status", "Institution / catalog", "Locality", "Date"], textColumns: 4,
      rows: gr.types.map((x: GbifRecord) => [x.types.join(", ") || "Type", x.specimen || x.institution || "not reported", x.locality || "not reported", x.date || "undated"]),
      links: gr.types.map((x: GbifRecord) => `https://www.gbif.org/occurrence/${x.key}`),
      note: `${TYPES_NOTE} From GBIF.org, retrieved ${today}; each type status links to its GBIF record.` });
  }
  if (gr.decades.length) {
    out.push({ title: "Records by decade (GBIF today)", columns: ["Decade", "Records"], rows: gr.decades.map((d: any) => [d.label, d.count.toLocaleString("en-US")]),
      note: `All ${gr.total.toLocaleString("en-US")} GBIF records of ${row.name} on ${today}, with or without coordinates; this map's release is fixed at its own download, so its counts can differ.` });
  }
  return out;
}

/** 2026-12-13: species report tables: recorded in the same basins (top 10), and its genus among them. */
function coRecordedTables(doc: any, row: any): any[] {
  if (!doc) return [];
  const own = basinsOf(doc, row.key);
  const top = coRecorded(doc, row.key, state.speciesRows, 10);
  if (!own || !top.length) return [];
  const g = genusOfRow(row);
  const cong = sameGenus(doc, row.key, state.speciesRows, g, 10).filter((c) => !top.some((t) => t.key === c.key));
  const lvl = (state.manifest?.layers as any)?.cooccurrence?.level;
  const table = (title: string, rows: any[]) => ({ title, columns: ["Species", "Family", "Shared basins"], textColumns: 2,
    rows: rows.map((c) => [c.name, c.family || "", shareText(c, own)]), links: rows.map((c) => speciesReportUrl(c.key)) });
  return [
    { ...table(`Recorded in the same basins (top ${top.length})`, top), note: `${COOCCUR_ABOUT}${lvl ? ` Counted on ${levelLabel(Number(lvl)).toLowerCase()}.` : ""}` },
    ...(cong.length ? [{ ...table(`More ${g} species in its basins (${cong.length})`, cong), note: `Other ${g} species with records in at least one of its basins, beyond the top ${top.length} above.` }] : []),
  ];
}

function griisWord(g: any): string {
  return g ? (g.invasive ? "invasive" : "introduced") : "";
}

/** 2026-12-13: the species report's extras, loaded before the report is built: the climate of the basin with
 * most records, and up to three credited photos. Each fails quietly. */
async function loadSpeciesReportExtras(r: any): Promise<void> {
  const row = r.row;
  const doc = r.basinsDoc;
  const brows: any[] = doc && doc.species ? doc.species[String(row.key)] || [] : [];
  const best = [...brows].sort((a, b) => b[2] - a[2])[0];
  r.topBasin = null;
  const hasMonths = r.profileDoc ? Boolean(profileMonths(r.profileDoc, row.key)) : false;
  if (best && state.manifest && !hasMonths) {
    try {
      const path = basinShardPath(state.manifest, String(best[0]));
      const sdoc = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, path), 8000);
      const entry: any = shardEntry(sdoc, String(best[0]));
      if (entry && entry.environment) r.topBasin = { hid: String(best[0]), count: Number(best[2]) || 0, env: entry.environment };
    } catch (_err) {
      r.topBasin = null;
    }
  }
  // 2026-12-13: type specimens and records by decade, from GBIF today
  r.gbifReport = null;
  try {
    const base = taxonParams(row.key, state.keyType);
    const [years, ts] = await Promise.all([gbifJson(searchUrl(facetParams(base, "year", 400))), gbifJson(searchUrl(facetParams(base, "typeStatus", 20)))]);
    const statuses = facetCounts(ts, "typeStatus").map((x) => x.name).filter((x) => x && x !== "NOTATYPE");
    const tj = statuses.length ? await gbifJson(searchUrl([...base, ...statuses.map((t) => ["typeStatus", t] as [string, string]), ["limit", "30"]])) : null;
    const total = Number(years && years.count) || 0;
    r.gbifReport = { total, decades: decades(facetCounts(years, "year"), total), types: (tj && Array.isArray(tj.results) ? tj.results : []).map(recordRow) };
  } catch (_err) {
    r.gbifReport = null;
  }
  r.photos = [];
  try {
    const byKey = state.keyType !== "col" && /^\d{1,10}$/.test(String(row.key));
    const q = byKey ? `taxonKey=${encodeURIComponent(String(row.key))}` : `scientificName=${encodeURIComponent(String(row.name))}`;
    const json = await gbifJson(`https://api.gbif.org/v1/occurrence/search?mediaType=StillImage&limit=24&${q}`);
    r.photos = photosFromSearch(json, photoEmbedRule(), 24).filter((ph) => ph.show && ph.thumb && !ph.document).slice(0, 3);
  } catch (_err) {
    r.photos = [];
  }
}

/** 2026-12-13: absolute link to this map's species report, for species names in printed/saved reports. */
function speciesReportUrl(key: any, map: string = ""): string | undefined {
  if (key == null || key === "") return undefined;
  return `${siteHome()}?dataset=${encodeURIComponent(map || (state.dataset ? state.dataset.id : "default"))}&report=species&species=${encodeURIComponent(String(key))}`;
}

function speciesNameLink(key: any, name: string): string {
  if (key !== undefined && key !== null && state.rowByKey.has(String(key))) {
    return `<button type="button" class="link-btn sp-link" data-sp-page="${escapeHtml(String(key))}" title="Species page"><em>${escapeHtml(name)}</em></button>`;
  }
  return `<em>${escapeHtml(name)}</em>`;
}

/** Any [data-sp-page] button on the page opens that species page. */
function bindSpeciesPageLinks(): void {
  document.addEventListener("click", (e: any) => {
    const b = e.target && e.target.closest ? e.target.closest("[data-sp-page]") : null;
    if (!b) return;
    const row = state.rowByKey.get(String(b.getAttribute("data-sp-page")));
    if (!row) return;
    e.preventDefault();
    openSpeciesReport(row);
  });
}

function openSpeciesReport(row: any, keepCamera = false): void {
  if (!row) return;
  const sel: any = state.selection;
  if (!sel || sel.kind !== "species" || sel.label !== row.name) {
    const entry = state.taxonEntries.find((e) => e.kind === "species" && String(e.speciesKeys[0]) === String(row.key));
    if (entry) {
      if (keepCamera) {
        const cam = state.mapInstance ? { c: state.mapInstance.getCenter(), z: state.mapInstance.getZoom() } : null;
        applySelection(entry);
        if (cam && state.mapInstance) state.mapInstance.jumpTo({ center: cam.c, zoom: cam.z });
      } else applySelection(entry);
    }
  }
  state.report = { kind: "species", row, basinSort: "records" } as any;
  openReportDrawer();
}

function speciesStatesTable(key: any): any[] {
  if (!state.places) return [];
  const rows: string[][] = [];
  for (const g of speciesStates(state.places, key)) {
    for (const st of g.states) rows.push([st.name, countryName(g.country, "en"), st.count.toLocaleString("en-US")]);
  }
  return rows.length ? [{ title: `States and provinces (${rows.length})`, columns: ["State or province", "Country", "Records"], rows }] : [];
}

/** 2026-12-12: "States and provinces" on a species page (builds with states.json), grouped by country. */
function speciesStatesHtml(key: any): string {
  if (!state.places) return "";
  const groups = speciesStates(state.places, key);
  const lang = navigator.language || "en";
  const n = groups.reduce((t, g) => t + g.states.length, 0);
  const item = (st: any) => `<li><button type="button" class="link-btn" data-sr-state="${escapeHtml(st.code)}">${escapeHtml(st.name)}</button> <span class="muted">${escapeHtml(st.count.toLocaleString("en-US"))}</span></li>`;
  const body = groups.map((g) => {
    const head = `<strong>${escapeHtml(countryName(g.country, lang))}</strong> <span class="muted">(${g.states.length})</span>`;
    const first = g.states.slice(0, 12).map(item).join("");
    const rest = g.states.slice(12);
    return `<div class="sr-state-group">${head}<ul class="sr-countries">${first}</ul>${rest.length
      ? `<details><summary>${rest.length} more in ${escapeHtml(countryName(g.country, lang))}</summary><ul class="sr-countries">${rest.map(item).join("")}</ul></details>` : ""}</div>`;
  }).join("");
  return `<section class="report-section">
      <h3>States and provinces <span class="muted">(${n})</span></h3>
      ${n ? body : `<p class="muted-note">None of its records lies in a state or province of its country.</p>`}
      <p class="muted-note">Each opens that place's report; “Map … alone” there shows only its records.</p>
    </section>`;
}

function speciesCountries(key: any): any[] {
  const out: any[] = [];
  for (const c of (state.countries && state.countries.countries) || []) {
    const sp = (c.species || []).find((x: any) => String(x.key) === String(key));
    if (sp) out.push({ code: c.code, name: countryName(c.code, navigator.language || "en"), count: Number(sp.count) || 0 });
  }
  return out.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** 2026-12-31: a species without a mapped record: why, and what is known of it all the same. None of the tools that need records. */
function renderBareSpecies(body: any, row: any, r: any): void {
  const key = String(row.key), names = commonNames(row, namesRanked).main;
  body.innerHTML = `
    <p class="sr-lead">${names ? `<strong>${escapeHtml(names)}</strong>, <em>${escapeHtml(row.name)}</em>` : `<strong><em>${escapeHtml(row.name)}</em></strong>`}
      <span id="sr-iucn">${row.iucn ? `<span class="iucn-badge iucn-${escapeHtml(row.iucn)}">${escapeHtml(row.iucn)}</span>` : ""}</span> ${citesBadgeHtml(citesFor(row), escapeHtml)}${row.authorship ? ` <span class="muted">${authorHtml(String(row.authorship), escapeHtml, { key: String(row.key), name: String(row.name) })}</span>` : ""}</p>
    <div id="sr-none" class="cov-note" aria-live="polite"><p class="muted-note">Asking why it has no mapped records…</p></div>
    <section class="report-section" id="sr-areas" aria-live="polite"><h3>Records without coordinates</h3><p class="muted-note">Asking GBIF…</p></section>
    <div id="sr-about"></div>
    <p id="sr-after"></p>
    <section class="report-section"><h3>Names and classification</h3>${speciesInfoHtml(row, false)}</section>
    <div id="sr-also"></div>
    <section class="report-section sr-empty" id="sr-drew"></section>
    <section class="report-section sr-empty" id="sr-reached"></section>
    <section class="report-section" id="sr-tree"><h3>Its relatives, on a map</h3><div id="sr-tree-box"><p class="muted-note">Loading…</p></div></section>
    <details class="report-section gbif-records" id="sr-gbif">
      <summary><h3 style="display:inline">Records on GBIF today</h3> <span class="muted">type specimens, collectors, every record</span></summary>
      <div id="sr-gbif-body"><p class="muted-note">Loading from GBIF…</p></div>
    </details>`;
  if (!embedMode) watchGenera(body);
  void unmapped(key).then((u) => {
    const box = getEl("sr-none");
    if (!box || state.report !== r) return;
    const why = reasonOf(u, { extinct: Boolean(row.extinct), withheld: Boolean(sensitiveInfo(state.sensitive, key)) });
    box.innerHTML = `<p><strong>${escapeHtml(why.title)}.</strong> ${escapeHtml(why.text)}</p>`;
    const at = getEl("sr-iucn");
    if (at && !row.iucn && u && u[3] && u[3] !== "NE") at.innerHTML = `<span class="iucn-badge iucn-${escapeHtml(u[3])}" title="IUCN Red List">${escapeHtml(u[3])}</span>`;
  });
  void fillAreas(row, r, true); // 2027-01-01
  void fillWords(row, "sr-about");
  void readNamedAfter().then((doc) => {
    const el = getEl("sr-after"), said = embedMode ? "" : namedAfterHtml(doc, key, (code) => placeInSentence(countryName(code, "en")), escapeHtml);
    if (el && said) el.innerHTML = `${said} <span class="muted">A name is not a record: this is a place it is named after, not a place where we know it was found.</span>`; else el?.remove();
  });
  void fillAlsoIn(row, r);
  void fillReached(row, r);
  whenSeen("sr-tree", () => void fillTree(row, r));
  getEl("sr-gbif")?.addEventListener("toggle", (e: any) => { if (e.target.open && !r.gbif) void loadGbifRecords(row, r); });
}

function renderSpeciesReport(body: any, title: any, r: any): void {
  const row = r.row;
  if (title) title.textContent = speciesTitle(row);
  if (!(Number(row.occurrence_count) > 0)) { renderBareSpecies(body, row, r); return; }
  const doi = state.manifest?.provenance?.gbif_doi || "";
  const countries = speciesCountries(row.key);
  const years = row.first_year ? `${row.first_year}–${row.last_year || row.first_year}` : "undated";
  const farOff = farCountFor(state.manifest, String(row.name));
  // 2026-12-26: the finding first (what, where, in what habitat, with what), then the tables, then names and sources
  const has = (layer: string) => Boolean((state.manifest?.layers as any)?.[layer]);
  body.innerHTML = `
    <div id="sr-hero" aria-live="polite"></div>
    <p class="sr-lead">${commonNames(row, namesRanked).main ? `<strong>${escapeHtml(commonNames(row, namesRanked).main)}</strong>, <em>${escapeHtml(row.name)}</em>` : `<strong><em>${escapeHtml(row.name)}</em></strong>`}
      ${row.iucn ? `<span class="iucn-badge iucn-${escapeHtml(row.iucn)}">${escapeHtml(row.iucn)}</span>` : ""} ${citesBadgeHtml(citesFor(row), escapeHtml)}${row.authorship ? ` <span class="muted">${authorHtml(String(row.authorship), escapeHtml, { key: String(row.key), name: String(row.name) })}</span>` : ""}<br />${escapeHtml(speciesSentence({ records: Number(row.occurrence_count || 0), basins: Number(row.basin_count || 0), first: Number(row.first_year) || 0, last: Number(row.last_year) || 0, countries }))}</p>
    <div id="sr-about"></div>
    <p id="sr-after"></p>
    <div class="metric-grid">
      <div class="metric-tile"><div class="metric-label">Records mapped</div><div class="metric-value">${escapeHtml(Number(row.occurrence_count || 0).toLocaleString("en-US"))}</div></div>
      <div class="metric-tile hidden" title="All records of the species on GBIF today, those without coordinates too"><div class="metric-label">Records on GBIF</div><div class="metric-value" id="sr-gbif-total" data-key="${escapeHtml(String(row.key))}"></div></div>
      <div class="metric-tile"><div class="metric-label">Basins</div><div class="metric-value">${escapeHtml(Number(row.basin_count || 0).toLocaleString("en-US"))}</div></div>
      <div class="metric-tile"><div class="metric-label">Countries</div><div class="metric-value">${countries.length || "–"}</div></div>
      <div class="metric-tile"><div class="metric-label">Years</div><div class="metric-value">${escapeHtml(years)}</div></div>
    </div>
    <div class="btn-row">
      <button id="sr-fit" class="btn btn-small btn-primary" type="button">Zoom to its records</button>
      <button id="sr-basins-csv" class="btn btn-small btn-ghost" type="button" disabled>Download basins (CSV)</button>
    </div>
    ${has("profiles") ? `<section class="report-section" id="sr-habitat"><h3>Habitat at a glance</h3><p class="muted-note">Loading…</p></section>` : ""}
    ${has("cooccurrence") ? `<section class="report-section" id="sr-with"><h3>Recorded in the same basins</h3><p class="muted-note">Loading…</p></section>` : ""}
    <div id="sr-also"></div>
    <div id="sr-photos" class="photo-block" aria-live="polite"></div>
    <section class="report-section sr-empty" id="sr-drew"></section>
    <section class="report-section" id="sr-tree"><h3>Family tree and map</h3><div id="sr-tree-box"><p class="muted-note">Loading…</p></div></section>
    <section class="report-section sr-empty" id="sr-reached"></section>
    <section class="report-section">
      <h3>Basins with records</h3>
      <div id="sr-basins"><p class="muted-note">Loading…</p></div>
    </section>
    <section class="report-section sr-empty" id="sr-check"></section>
    <section class="report-section">
      <h3>Countries <span class="muted">(${countries.length})</span></h3>
      ${countries.length ? `<ul class="sr-countries">${countries.map((c) => `<li><button type="button" class="link-btn" data-sr-country="${escapeHtml(c.code)}">${escapeHtml(c.name)}</button> <span class="muted">${c.count.toLocaleString("en-US")}</span></li>`).join("")}</ul>`
        : `<p class="muted-note">No country information in this release.</p>`}
      ${farOff ? `<p class="muted-note">${farOff.toLocaleString("en-US")} of its records lie far from the rest, with few others near them. They are hidden on the map and not counted in these countries. Many are strays or mistakes; for a species that travels far, or a little surveyed river, they can be sound.${state.recordFilters.showFar ? "" : ` <button type="button" class="link-btn" id="sr-far">Show them on the map</button>`}</p>` : ""}
    </section>
    ${speciesStatesHtml(row.key)}
    <section class="report-section" id="sr-areas" aria-live="polite"><h3>Records without coordinates</h3><p class="muted-note">Asking GBIF…</p></section>
    <section class="report-section" id="sr-profile-section"><h3>Environmental profile</h3><div id="sr-water" data-key="${escapeHtml(String(row.key))}"></div><div id="sr-profile"></div></section>
    <section class="report-section"><h3>Names and classification</h3>${speciesInfoHtml(row, false)}</section>
    <details class="report-section gbif-records" id="sr-gbif">
      <summary><h3 style="display:inline">Records on GBIF</h3> <span class="muted">type specimens, collectors, records by decade, every record</span></summary>
      <div id="sr-gbif-body"><p class="muted-note">Loading from GBIF…</p></div>
    </details>
    <section class="report-section method-notes">
      <h3>About this page</h3>
      <p class="muted-note">Records and basins count this map's GBIF snapshot (${escapeHtml(state.manifest?.current_version || "")}); photos come live from GBIF.
        Basins are ${escapeHtml(levelLabel(Number((state.manifest?.layers as any)?.species_basins?.level || 6)).toLowerCase())}; countries are GBIF's interpreted country codes.
        Cite: GBIF.org occurrence download <a href="https://doi.org/${escapeHtml(doi)}" target="_blank" rel="noopener noreferrer">doi:${escapeHtml(doi)}</a>.</p>
    </section>`;
  getEl("sr-fit")?.addEventListener("click", () => fitToSelection());
  if (!embedMode) { gbifTotal(String(row.key)); fillGbifTile(String(row.key)); }
  getEl("sr-far")?.addEventListener("click", (e: any) => { setShowFar(true); e.target.replaceWith("They are on the map now."); });
  body.querySelectorAll("[data-sr-country]").forEach((b: any) => b.addEventListener("click", () => openCountryReport(b.getAttribute("data-sr-country"))));
  body.querySelectorAll("[data-sr-state]").forEach((b: any) => b.addEventListener("click", () => openCountryReport(b.getAttribute("data-sr-state"))));
  watchPeople(document.body); // 2026-12-31: authors, collectors and identifiers with a page here (people.ts)
  if (!embedMode) watchGenera(body); // 2026-12-27: genus names in the report lead to /genus
  void loadSpeciesPhotos(row, "sr-photos", "sr-hero");
  void fillWords(row, "sr-about");
  void readNamedAfter().then((doc) => { // 2026-12-31: the place it is named after
    const el = getEl("sr-after"), said = embedMode ? "" : namedAfterHtml(doc, String(row.key), (code) => placeInSentence(countryName(code, "en")), escapeHtml);
    if (el && said) el.innerHTML = said; else el?.remove();
  });
  void fillWater(row, "sr-water");
  void renderProfileBox(row, "sr-profile").then(() => { // no heading over nothing
    const part = getEl("sr-profile-section");
    if (part && state.report === r && !getEl("sr-profile")?.innerHTML && !getEl("sr-water")?.innerHTML) part.classList.add("sr-empty");
  });
  void fillSpeciesHabitat(row, r);
  void fillSpeciesWith(row, r);
  void renderSpeciesBasins(row, r);
  void fillToCheck(row, r);
  if (Number(row.occurrence_count) <= SOME_POINTS && !embedMode) void fillAreas(row, r, false); // 2027-01-01: at once, its areas may go on the map
  else whenSeen("sr-areas", () => void fillAreas(row, r, false));
  void fillAlsoIn(row, r);
  void fillReached(row, r);
  whenSeen("sr-tree", () => void fillTree(row, r));
  getEl("sr-gbif")?.addEventListener("toggle", (e: any) => { if (e.target.open && !r.gbif) void loadGbifRecords(row, r); });
}

/** 2026-12-26: the habitat in four figures and a year's climate, above everything else the report has on it. */
async function fillSpeciesHabitat(row: any, r: any): Promise<void> {
  const p = await speciesProfile(row, profileChoice).catch(() => null); // the records the reader chose, by default its native basins
  const box = getEl("sr-habitat");
  if (!box || state.report !== r) return;
  const rows = p ? p.rows : [];
  const n = p ? p.n : 0;
  const tiles = habitatTiles(rows, n);
  if (!tiles.length) { box.remove(); return; }
  const m = p!.months;
  const chart = m && !bothSides(row) ? climateChartSvg({ air_temp_c: m.t || [], precip_mm: m.p || [] }, 460, 180) : "";
  box.innerHTML = `<h3>Habitat at a glance</h3><p class="glance-say">${escapeHtml(habitatSentence(rows, n, p!.set === "native" ? "native" : p!.set === "checked" ? "checked" : ""))}</p>${tilesHtml(tiles, escapeHtml)}
    ${chart ? `<div class="glance-chart">${chart}<p class="muted-note"><span class="glance-key" style="background:#93c5fd"></span> Rain, mm a month <span class="glance-key" style="background:#dc2626"></span> Air temperature, °C. The middle one of its basins, month by month.</p></div>` : ""}
    <p class="muted-note">${escapeHtml(HABITAT_NOTE)} <button type="button" class="link-btn" id="sr-to-profile">All its environmental values</button></p>${embedMode ? "" : `<div class="btn-row"><a class="btn btn-small btn-ghost" href="${escapeHtml(habitatPageUrl(row.key))}">Its home river by river: seasons, satellite pictures, collecting places</a> <a class="btn btn-small btn-ghost" href="${escapeHtml(comparePageUrl([row.key]))}">Compare it with another species</a></div>`}`;
  getEl("sr-to-profile")?.addEventListener("click", () => {
    const part = getEl("sr-profile-section");
    const fold: any = part?.querySelector("details");
    if (fold) fold.open = true;
    part?.querySelector("h3")?.scrollIntoView({ block: "start", behavior: "smooth" });
  });
}

/** Two or three species side by side (/compare, comparepage.ts). */
const comparePageUrl = (keys: any[]): string => compareUrl(keys.map((k) => ({ dataset: state.dataset ? String(state.dataset.id) : "default", key: String(k) })));
/** The lines under a table that say what it stands on. */
const tableSource = (...settings: string[]): string => csvSource(state.manifest, state.dataset ? String(state.dataset.title) : "", fullMapUrl(viewLink(false)), isoDate(new Date()), settings);
/** Its page in the Habitat and Biotope Explorer (/habitat, habitat.ts). */
const habitatPageUrl = (key: any): string => `/habitat?dataset=${encodeURIComponent(state.dataset ? String(state.dataset.id) : "default")}&species=${encodeURIComponent(String(key))}`;

/** 2026-12-26: the species recorded in most of its basins, before only in the side panel. */
async function fillSpeciesWith(row: any, r: any): Promise<void> {
  const doc = await cooccurFor(row).catch(() => null);
  const box = getEl("sr-with");
  if (!box || state.report !== r) return;
  const own = basinsOf(doc, row.key);
  const rows = coRecorded(doc, row.key, state.speciesRows, 12);
  if (!rows.length) { box.remove(); return; }
  const list = (n: number) => togetherHtml(rows.slice(0, n), own, escapeHtml, (key) => { const s = state.rowByKey.get(key); const said = s ? commonNames(s, namesRanked).main || "" : ""; return said.charAt(0).toUpperCase() + said.slice(1); });
  const draw = (n: number) => {
    box.innerHTML = `<h3>Recorded in the same basins</h3>
      <p class="glance-say">From the map of ${escapeHtml(groupInWords())}, those that share the most of its ${escapeHtml(own.toLocaleString("en-US"))} basin${own === 1 ? "" : "s"}:</p>${list(n)}
      <div class="btn-row">${rows.length > n ? `<button type="button" class="btn btn-small btn-ghost" id="sr-with-more">Show ${rows.length}</button>` : ""}
        <button type="button" class="btn btn-small btn-ghost" id="sr-with-map">Show the first five on the map</button>
        ${embedMode ? "" : `<button type="button" class="btn btn-small btn-ghost" id="sr-with-home" title="The basin with most of its records: every species there, by size, food and habits">See the community of its main basin</button>`}</div>
      <p class="muted-note">${escapeHtml(COOCCUR_ABOUT)}</p>`;
    getEl("sr-with-more")?.addEventListener("click", () => { draw(rows.length); (box.querySelectorAll(".glance-bars button")[n] as HTMLElement | undefined)?.focus(); });
    getEl("sr-with-map")?.addEventListener("click", () => showTogether(row, rows));
    getEl("sr-with-home")?.addEventListener("click", async (e: any) => {
      e.currentTarget.disabled = true;
      const all: any = await ensureSpeciesBasins().catch(() => null);
      const hid = homeBasin((all && all.species && all.species[String(row.key)]) || []);
      if (hid) await openCommunity(hid);
    });
  };
  draw(5);
}

/** A section of the open report, once it is there: from the Tools menu. */
function showReportPart(id: string): void {
  for (const ms of [300, 1200, 2500]) setTimeout(() => (getEl(id)?.querySelector("h3") as HTMLElement | null)?.scrollIntoView({ block: "start" }), ms); // the parts above it still load
}

/** 2026-12-12: the companion Chrome extension, on fish maps only (it highlights fish names). */
function companionHtml(): string {
  const theme = state.dataset ? String(state.dataset.theme || "") : "Fishes";
  if (theme && theme !== "Fishes" && theme !== "Invasive species") return "";
  return `<p class="muted-note companion">Reading about fishes in Chrome? We recommend the free <a href="${escapeHtml(EXTENSION_URL)}" target="_blank" rel="noopener noreferrer">Fish Taxonomy Highlighter</a>: it marks fish names on web pages and in PDFs, with the same Catalogue of Life names.</p>`;
}

// read by the browser tests (no data, only counts and the view); guarded: build checks run this module outside a browser
if (typeof window !== "undefined") (window as any).__figureState = figureState;

let speciesLinkPlan: SpeciesLinkPlan | null = null;
let speciesMapsLoading: Promise<any> | null = null;
let speciesMapsDoc: any = null; // the loaded species-maps.json, once known

/** releases/species-maps.json (which live maps have each species), once; null when missing. */
function loadSpeciesMaps(): Promise<any> {
  if (!speciesMapsLoading) {
    speciesMapsLoading = fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, "/releases/species-maps.json"), 6000)
      .then((doc: any) => (doc && doc.schema === "basinmap-species-maps/1" ? doc : null))
      .catch(() => null)
      .then((doc: any) => { speciesMapsDoc = doc; return doc; });
  }
  return speciesMapsLoading;
}

let speciesNamesLoading: Promise<any> | null = null;

let fishNamesLoad: Promise<any> | null = null;

/** 2026-12-25: fish-names.json, the fishes no map has (about 0.8 MB), when a list or paper is first read. */
function loadFishNames(): Promise<any> {
  return (fishNamesLoad ??= fetchJsonWithTimeout("/fish-names.json", 20000).catch(() => { fishNamesLoad = null; return null; }));
}

/** releases/species-names.json (scientific names and synonyms -> species keys, 2026-12-13), once; null when missing. */
function loadSpeciesNames(): Promise<any> {
  if (!speciesNamesLoading) {
    speciesNamesLoading = fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, "/releases/species-names.json"), 15000)
      .then((doc: any) => (doc && doc.schema === "basinmap-species-names/1" ? doc : null))
      .catch(() => null);
  }
  return speciesNamesLoading;
}

/** The open map's species names and synonyms (normalised) -> species keys, for the species list without species-names.json. */
function openMapNames(): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const e of state.taxonEntries || []) {
    if ((e.kind === "species" || e.kind === "synonym") && Array.isArray(e.speciesKeys)) out.set(e.norm, e.speciesKeys.map(String));
  }
  return out;
}

/** "Also in" on a species page: the other live maps with records of it. */
async function fillAlsoIn(row: any, r: any): Promise<void> {
  if (state.datasets.length < 2 || !state.dataset) return;
  const idx = await loadSpeciesMaps();
  const box = getEl("sr-also");
  if (!idx || !box || state.report !== r) return;
  const key = String(row.key);
  const maps = mapsForSpecies(idx, key, state.datasets.map((d) => d.id));
  // 2026-12-18: from an embed, another map's page opens on basinmap.org in a new tab
  box.innerHTML = alsoInHtml(maps, state.dataset.id, (id) => `${embedMode ? siteHome() : ""}?dataset=${encodeURIComponent(id)}&report=species&species=${encodeURIComponent(key)}`, escapeHtml);
  if (embedMode) box.querySelectorAll("a").forEach((a: any) => { a.target = "_blank"; a.rel = "noopener"; });
}

/** Runs when the part comes near the screen: what it reads is a map of its own. */
function whenSeen(id: string, run: () => void): void {
  const part = getEl(id);
  if (!part) return;
  if (typeof IntersectionObserver === "undefined") { run(); return; }
  const eye = new IntersectionObserver((seen) => { if (seen.some((s) => s.isIntersecting)) { eye.disconnect(); run(); } }, { rootMargin: "300px" });
  eye.observe(part);
}

/** 2026-12-27: what is worth knowing of the species, or else of its genus or family, with sources (descriptions.ts). */
async function fillWords(row: any, id: string): Promise<void> {
  const name = String(row.name), key = String(row.key), family = (await readGenus(name.split(" ")[0]).catch(() => null))?.f?.[0], box = getEl(id);
  if (box) void fillAbout(box, "species", name, { family, key, embed: embedMode });
}

/** 2026-12-27: the family tree open at this species, with the rest of its genus and a map for comparing them (treemap.ts). */
async function fillTree(row: any, r: any): Promise<void> {
  const name = String(row.name), genus = name.split(" ")[0], key = String(row.key), family = await familyOf(genus).catch(() => null);
  const box = getEl("sr-tree-box"), here = family?.genera.find((g) => g.name === genus)?.rows?.find((s) => s.key === key);
  if (!box || state.report !== r || box.classList.contains("tx-box")) return; // the report can be drawn twice while the names are read
  if (!family || !here) { getEl("sr-tree")?.remove(); return; }
  box.innerHTML = "";
  mountTree(box, { families: [family], open: [genus], current: key, picks: here.n ? [{ id: speciesId(key), kind: "species", name, refs: [here] }] : [], home: embedMode ? siteHome().replace(/\/$/, "") : "", newTab: embedMode, told: true });
}

/** 2026-12-26: "How this fish reached science", with the species merged into it and split from it (reached.ts); nothing when we know nothing. */
async function fillReached(row: any, r: any): Promise<void> {
  const key = String(row.key), theme = state.dataset ? String(state.dataset.theme || "") : "Fishes";
  const [file, people, refs] = await Promise.all([fetchJsonWithTimeout(beginningsFile(key), 10000).catch(() => null), peopleIndex(), ensureSpeciesRefs().catch(() => null)]);
  const box = getEl("sr-reached");
  if (!file || !box || state.report !== r) return;
  box.innerHTML = reachedHtml(file.species[key], { key, name: String(row.name), authorship: String(row.authorship || ""), records: Number(row.occurrence_count || 0), basins: Number(row.basin_count || 0) },
    { museums: file.museums, people, paper: publishedInUrl(publishedInFor(refs, key)), noun: animalOf(state.dataset?.id, row.family).one, country: (code) => countryName(code, navigator.language || "en"), home: embedMode ? siteHome().replace(/\/$/, "") : "" }, escapeHtml);
  box.classList.toggle("sr-empty", !box.innerHTML);
  const drew = getEl("sr-drew");
  if (drew) {
    drew.innerHTML = drewHtml(file.species[key]?.drew, animalOf(state.dataset?.id, row.family).one, embedMode ? siteHome().replace(/\/$/, "") : "");
    drew.classList.toggle("sr-empty", !drew.innerHTML);
    if (embedMode) drew.querySelectorAll("a").forEach((a: any) => { a.target = "_blank"; a.rel = "noopener"; });
  }
  if (embedMode) box.querySelectorAll("a").forEach((a: any) => { a.target = "_blank"; a.rel = "noopener"; });
}

/** 2026-12-31: the basins whose records look out of place, with the reason and the records themselves (recordquality.ts). */
async function fillToCheck(row: any, r: any): Promise<void> {
  const j = await judgedBasins(row).catch(() => null);
  if (!j) return;
  await loadWorldNames();
  const box = getEl("sr-check");
  if (!box || state.report !== r) return;
  const at = (id: string): any[] => j.env.get(id) || [];
  box.innerHTML = toCheckHtml(j.uses, (id) => useBasinName(j, id), (c) => countryName(c, "en"), (id) => (typeof at(id)[1] === "number" ? gbifAround(row.key, state.keyType, at(id)[1], at(id)[2]) : ""), escapeHtml);
  box.classList.toggle("sr-empty", !box.innerHTML);
}

async function renderSpeciesBasins(row: any, r: any): Promise<void> {
  const box = getEl("sr-basins");
  if (!box) return;
  let doc: any = null;
  try {
    doc = await ensureSpeciesBasins();
  } catch (_err) {
    doc = null;
  }
  await loadWorldNames();
  if (getEl("sr-basins") !== box || state.report !== r) return;
  const rows: any[] = doc && doc.species ? doc.species[String(row.key)] || [] : [];
  if (!rows.length) {
    box.innerHTML = `<p class="muted-note">No basin list in this release.</p>`;
    return;
  }
  const level = String(doc.level || 6).padStart(2, "0");
  // Builds from 2026-12-11: [name, main country] per basin.
  const names: any = {};
  nameBasinInfo(basinNames, doc.basin_info);
  for (const [hid, inf] of Object.entries(doc.basin_info || {}) as any[]) {
    const country = inf && inf[1] && inf[1] !== "unknown" ? countryName(String(inf[1]), navigator.language || "en") : "";
    names[hid] = [inf && inf[0] ? inf[0] : "", country].filter(Boolean).join(" · ");
  }
  const sorted = [...rows].sort((a, b) => (r.basinSort === "first" ? (a[1] || 9999) - (b[1] || 9999) : b[2] - a[2]) || String(a[0]).localeCompare(String(b[0])));
  const shown = sorted.slice(0, 100);
  box.innerHTML = `<div class="checklist-controls"><select id="sr-basin-sort" aria-label="Sort basins">
      <option value="records"${r.basinSort !== "first" ? " selected" : ""}>Most records</option>
      <option value="first"${r.basinSort === "first" ? " selected" : ""}>First recorded</option></select>
      <span class="muted-note">${rows.length.toLocaleString("en-US")} basin${rows.length === 1 ? "" : "s"}${rows.length > shown.length ? `, first ${shown.length} shown` : ""}</span></div>
    <div class="table-scroll"><table class="species-table"><thead><tr><th>Basin</th><th class="num">Records</th><th class="num">First year</th><th class="num">Stated introduced</th></tr></thead>
    <tbody>${shown.map((b, i) => `<tr><td><button type="button" class="link-btn" data-sr-basin="${escapeHtml(b[0])}">${escapeHtml(names[String(b[0])] || `Basin ${b[0]}`)}</button>${names[String(b[0])] ? `<div class="muted-note">${escapeHtml(b[0])}</div>` : ""}${i < 10 && !embedMode ? `<button type="button" class="link-btn sr-community" data-sr-community="${escapeHtml(b[0])}">Explore this basin's community</button>` : ""}</td>
      <td class="num">${escapeHtml(Number(b[2]).toLocaleString("en-US"))}</td><td class="num">${b[1] ? escapeHtml(b[1]) : "–"}</td><td class="num">${b[3] ? escapeHtml(b[3]) : ""}</td></tr>`).join("")}</tbody></table></div>`;
  getEl("sr-basin-sort")?.addEventListener("change", (e: any) => {
    r.basinSort = e.target.value;
    void renderSpeciesBasins(row, r);
  });
  box.querySelectorAll("[data-sr-community]").forEach((b: any) => b.addEventListener("click", () => void openCommunity(String(b.getAttribute("data-sr-community")))));
  box.querySelectorAll("[data-sr-basin]").forEach((b: any) => b.addEventListener("click", async () => {
    const hid = String(b.getAttribute("data-sr-basin"));
    const inf = doc.basin_info ? doc.basin_info[hid] : null;
    await openBasinById(hid, level, inf && inf[0] ? String(inf[0]) : undefined);
    if (state.report && state.report.kind === "basin") openReportDrawer();
  }));
  const csvBtn = getEl("sr-basins-csv");
  if (csvBtn) {
    csvBtn.disabled = false;
    csvBtn.onclick = () => {
      const q = (v: any) => {
        const t = String(v ?? "");
        const dq = String.fromCharCode(34);
        return t.includes(dq) || t.includes(",") || t.includes("\n") ? `${dq}${t.split(dq).join(dq + dq)}${dq}` : t;
      };
      const lines = [["hybas_id", "basin_name", "level", "records", "first_year", "stated_introduced_records", "check"].join(","),
        ...sorted.map((b) => { const u = judged?.key === String(row.key) ? judged.doc?.uses.find((x) => x.id === String(b[0])) : null;
          return [b[0], q(names[String(b[0])] || ""), Number(level), b[2], b[1] || "", b[3] || 0, q(u ? (u.passes ? "" : `${u.label}: ${u.why}`) : "")].join(","); })];
      const head = `# ${row.name}: basins with records in basinmap.org release ${state.manifest?.current_version || ""}; GBIF.org doi:${state.manifest?.provenance?.gbif_doi || ""}`;
      downloadBlob(new Blob([`${head}\n${lines.join("\n")}\n`], { type: "text/csv;charset=utf-8" }), exportFileName(`basins ${row.name}`, "csv", new Date()));
    };
  }
}

function openCountryReport(code: string): void {
  const c = placeEntry(code);
  if (!c) return;
  state.report = { kind: "country", country: c, sort: "count", query: "", iucn: "" };
  openReportDrawer();
}

function renderCountryReport(body: any, title: any, r: any): void {
  const c = r.country;
  const isState = c.kind === "state";
  const name = placeName(c.code);
  const griisCode = isState ? c.country : c.code; // GRIIS checklists are per country
  if (title) title.textContent = name;
  const doubt = doubtfulAt(r, c);
  const split = setApart((c.species || []) as any[], (sp) => String(sp.key), doubt);
  const listed: any[] = r.apart ? c.species || [] : split.kept;
  const species = sortChecklist(filterChecklist(listed, r.query, r.iucn), r.sort);
  const rows = species
    .map((sp: any) => `<tr><td>${speciesNameLink(sp.key, sp.name)}<div class="muted-note">${escapeHtml(kindAndFamily(sp.name || "", sp.family || ""))}</div>${doubtBadge(doubt.get(String(sp.key)))} ${r.saidIntroduced?.has(String(sp.key)) ? SAID_BADGE : ""} ${griisBadgeFor(sp.key, { [griisCode]: 1 })} ${sensitiveBadgeHtml(sensitiveInfo(state.sensitive, sp.key), escapeHtml)}</td>
      <td><span class="iucn-badge iucn-${escapeHtml(sp.iucn || "NE")}">${escapeHtml(sp.iucn || "NE")}</span></td>
      <td class="num">${escapeHtml(Number(sp.count).toLocaleString("en-US"))}</td>
      <td>${referenceLinksHtml(sp.key, sp.name, 2)}</td></tr>`)
    .join("");
  const doi = state.manifest?.provenance?.gbif_doi || "";
  const subStates = isState ? [] : statesOf(placesDoc(), c.code);
  const noState = !isState && state.places && state.places.no_state ? Number(state.places.no_state[c.code] || 0) : 0;
  const statesHtml = subStates.length ? `
    <section class="report-section">
      <h3>States and provinces <span class="muted">(${subStates.length})</span></h3>
      <div class="table-scroll"><table class="species-table">
        <thead><tr><th>${escapeHtml(subStates[0].type || "Division")}</th><th class="num">Species</th><th class="num">Records</th></tr></thead>
        <tbody>${subStates.map((st: any) => `<tr><td><button type="button" class="link-btn" data-state-open="${escapeHtml(st.code)}">${escapeHtml(st.name)}</button></td>
          <td class="num">${escapeHtml(r.apart ? st.species_count : Number(st.species_count) - doubtfulAt(r, st).size)}</td><td class="num">${escapeHtml(Number(st.occurrence_count).toLocaleString("en-US"))}</td></tr>`).join("")}</tbody>
      </table></div>
      ${noState ? `<p class="muted-note">${escapeHtml(noState.toLocaleString("en-US"))} records are in no state or province (offshore, or beyond the boundary data).</p>` : ""}
      <p class="muted-note">To combine several, tick “Select several” in the country list and search for them by name.</p>
    </section>` : "";
  const placeLine = isState
    ? `${escapeHtml(c.type || "State or province")} in ${escapeHtml(countryName(c.country, navigator.language || "en"))}${c.iso ? ` · ISO 3166-2 ${escapeHtml(c.iso)}` : ""}`
    : `${escapeHtml(CONTINENT_NAMES[c.continent || "unknown"] || "")}${c.code !== "unknown" ? ` · ISO code ${escapeHtml(c.code)}` : ""}`;
  body.innerHTML = `
    <p class="muted-note">${placeLine}${isState ? ` · <button type="button" class="link-btn" data-state-open="${escapeHtml(c.country)}">${escapeHtml(countryName(c.country, navigator.language || "en"))} report</button>` : ""}</p>
    <div class="metric-grid">
      <div class="metric-tile"><div class="metric-label">Records</div><div class="metric-value">${escapeHtml(Number(c.occurrence_count).toLocaleString("en-US"))}</div></div>
      <div class="metric-tile"><div class="metric-label">Species</div><div class="metric-value">${escapeHtml(r.apart ? c.species_count : Number(c.species_count) - split.apart.length)}</div>${apartNote(split.apart.length, r.apart)}</div>
      <div class="metric-tile"><div class="metric-label">Threatened species</div><div class="metric-value">${escapeHtml(split.apart.length && !r.apart ? split.threatened : c.threatened_species)}</div></div>
      <div class="metric-tile"><div class="metric-label">Years</div><div class="metric-value">${c.min_year ? `${escapeHtml(c.min_year)}–${escapeHtml(c.max_year)}` : "undated"}</div></div>
    </div>
    <div class="btn-row">
      <button id="country-place" class="btn btn-small btn-primary" type="button" ${placeFilterAvailable([c.code]) ? "" : "disabled"}>Map ${escapeHtml(name)} alone</button>
      <button id="country-show" class="btn btn-small btn-ghost" type="button" ${listed.length ? "" : "disabled"}>Show these species everywhere</button>
      <button id="country-csv" class="btn btn-small btn-ghost" type="button">Download list (CSV)</button>
    </div>
    <p class="muted-note">${placeFilterAvailable([c.code]) ? `“Map ${escapeHtml(name)} alone” shows only the records made there (you can fade the rest in instead).`
      : `Showing one place alone needs a newer build of this map.`} “Show these species everywhere” highlights its species wherever they were recorded.</p>
    <section class="report-section">
      <h3>Species recorded in ${escapeHtml(name)} <span class="muted">(${species.length} of ${listed.length})</span></h3>
      <div class="checklist-controls">
        <input id="report-q" type="search" placeholder="Filter by name or family" value="${escapeHtml(r.query)}" aria-label="Filter species" />
        <select id="report-iucn" aria-label="IUCN category">
          <option value="">All categories</option>
          <option value="threatened"${r.iucn === "threatened" ? " selected" : ""}>Threatened (CR, EN, VU)</option>
        </select>
        <select id="report-sort" aria-label="Sort species">
          <option value="count"${r.sort === "count" ? " selected" : ""}>Most records</option>
          <option value="name"${r.sort === "name" ? " selected" : ""}>Name</option>
          <option value="family"${r.sort === "family" ? " selected" : ""}>Family</option>
          <option value="iucn"${r.sort === "iucn" ? " selected" : ""}>Most threatened</option>
        </select>
      </div>
      <div class="table-scroll"><table class="species-table">
        <thead><tr><th>Species</th><th>IUCN</th><th class="num">Records</th><th></th></tr></thead>
        <tbody>${rows || `<tr><td colspan="4" class="muted-note">No species match.</td></tr>`}</tbody>
      </table></div>
      ${apartHtml(split.apart.map((sp: any) => ({ name: sp.name, count: Number(sp.count || 0), why: doubt.get(String(sp.key))! })), Boolean(r.apart), escapeHtml)}
    </section>
    ${statesHtml}
    ${otherMapsSectionHtml()}
    <section class="report-section method-notes">
      <h3>About these numbers</h3>
      <p class="muted-note">${isState ? `A record's state or province is the Natural Earth first-level division of its GBIF country
        that contains it, or the nearest one within a few km (coasts and border rivers). Natural Earth boundaries are public domain.`
        : `Countries are GBIF's interpreted country code for each record (ISO 3166-1); records GBIF could
        not place in a country are grouped as “Country not recorded”.`} Counts include only records in this release.
        Cite: GBIF.org occurrence download <a href="https://doi.org/${escapeHtml(doi)}" target="_blank" rel="noopener noreferrer">doi:${escapeHtml(doi)}</a>.</p>
    </section>`;
  fillOtherMapsForCountries([c.code]);
  bindApart(r);
  body.querySelectorAll("[data-state-open]").forEach((b: any) => b.addEventListener("click", () => openCountryReport(b.getAttribute("data-state-open"))));
  getEl("report-q")?.addEventListener("input", (e: any) => {
    r.query = e.target.value;
    rerenderReportKeepingFocus("report-q");
  });
  getEl("report-iucn")?.addEventListener("change", (e: any) => {
    r.iucn = e.target.value;
    renderReport();
  });
  getEl("report-sort")?.addEventListener("change", (e: any) => {
    r.sort = e.target.value;
    renderReport();
  });
  getEl("country-place")?.addEventListener("click", () => setPlaceFilter([c.code], "only", true));
  getEl("country-show")?.addEventListener("click", () => {
    const keys = listed.map((sp: any) => sp.key);
    applySelection({ kind: "country", label: name, detail: `${keys.length} species`, speciesKeys: keys, norm: "", bbox: c.bbox } as any);
  });
  getEl("country-csv")?.addEventListener("click", () => {
    const csv = checklistCsv(species, { title: `Species recorded in ${name}`, version: state.manifest?.current_version, doi, authorityOf: authorityOfKey, ...doubtMeta(doubt, r.apart) });
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), exportFileName(`species ${name}`, "csv", new Date()));
  });
}

// --- 2026-12-12: several countries at once ----------------------------------------------------------

function openCountriesReport(codes: string[]): void {
  const doc = placesDoc();
  const { codes: kept, covered } = resolveOverlap(codes, doc); // a state inside a chosen country counts once
  const combined = combineCountries(doc, kept);
  if (!combined) return;
  if (combined.codes.length === 1) {
    openCountryReport(combined.codes[0]);
    return;
  }
  state.report = { kind: "countries", codes: combined.codes, combined, covered, mode: "any", sort: "count", query: "", iucn: "" };
  openReportDrawer();
}

function countriesReportTitle(codes: string[], maxNamed: number): string {
  return countriesTitle(codes.map((c) => placeName(c)), maxNamed);
}

const COUNTRY_MODE_LABELS: Record<string, string> = {
  any: "Found in any of them",
  all: "Found in all of them",
  only: "Found in only one of them",
};

/** The species of the combined report as shown: mode, then filter and sort. */
function countriesReportSpecies(r: any): any[] {
  return sortChecklist(filterChecklist(filterByMode(combinedKept(r), r.mode, r.codes.length), r.query, r.iucn), r.sort);
}

function renderCountriesReport(body: any, title: any, r: any): void {
  const cb = r.combined;
  const codes: string[] = r.codes;
  const lang = navigator.language || "en";
  const names = codes.map((c) => placeName(c));
  const anyState = codes.some((c) => isStateCode(c));
  const what = anyState ? "places" : "countries";
  if (title) title.textContent = countriesTitle(names, 3);
  const perCountry = codes.length <= 5;
  const species = countriesReportSpecies(r);
  const kept = combinedKept(r);
  const inMode = filterByMode(kept, r.mode, codes.length);
  const doubt = doubtfulOver(r, codes);
  const apart = cb.species.filter((sp: any) => doubt.has(String(sp.key)));
  const fmt = (n: any) => escapeHtml(Number(n || 0).toLocaleString("en-US"));
  const rows = species
    .map((sp: any) => `<tr><td>${speciesNameLink(sp.key, sp.name)}<div class="muted-note">${escapeHtml(kindAndFamily(sp.name || "", sp.family || ""))}</div>${griisBadgeFor(sp.key, sp.by)} ${sensitiveBadgeHtml(sensitiveInfo(state.sensitive, sp.key), escapeHtml)}</td>
      <td><span class="iucn-badge iucn-${escapeHtml(sp.iucn || "NE")}">${escapeHtml(sp.iucn || "NE")}</span></td>
      ${perCountry ? codes.map((c) => `<td class="num${sp.by[c] ? "" : " muted"}">${sp.by[c] ? fmt(sp.by[c]) : "–"}</td>`).join("") : `<td class="num">${escapeHtml(sp.countries)}</td>`}
      <td class="num">${fmt(sp.count)}</td></tr>`)
    .join("");
  const head = perCountry
    ? codes.map((c) => `<th class="num" title="${escapeHtml(placeName(c, true))}">${escapeHtml(c === "unknown" ? "?" : c)}</th>`).join("")
    : `<th class="num">${anyState ? "Places" : "Countries"}</th>`;
  const doi = state.manifest?.provenance?.gbif_doi || "";
  const chips = codes.map((c) => `<button type="button" class="chip-btn" data-cr-one="${escapeHtml(c)}">${escapeHtml(placeName(c, isStateCode(c)))}</button>`).join(" ");
  const covered: string[] = r.covered || [];
  body.innerHTML = `
    <p class="muted-note">${codes.length} ${what}: ${chips}</p>
    ${cb.missing.length ? `<p class="muted-note">No records in this map for: ${escapeHtml(cb.missing.map((c: string) => placeName(c, true)).join(", "))}.</p>` : ""}
    ${covered.length ? `<p class="muted-note">Left out because their country is chosen too (counted once): ${escapeHtml(covered.map((c: string) => placeName(c, true)).join(", "))}.</p>` : ""}
    <div class="metric-grid">
      <div class="metric-tile"><div class="metric-label">Records</div><div class="metric-value">${fmt(cb.occurrence_count)}</div></div>
      <div class="metric-tile"><div class="metric-label">Species</div><div class="metric-value">${fmt(kept.length)}</div>${apartNote(apart.length, r.apart)}</div>
      <div class="metric-tile"><div class="metric-label">Threatened species</div><div class="metric-value">${fmt(kept.filter((sp: any) => ["CR", "EN", "VU"].includes(sp.iucn)).length)}</div></div>
      <div class="metric-tile"><div class="metric-label">Years</div><div class="metric-value">${cb.min_year ? `${escapeHtml(cb.min_year)}–${escapeHtml(cb.max_year)}` : "undated"}</div></div>
    </div>
    <div class="btn-row">
      <button id="countries-place" class="btn btn-small btn-primary" type="button" ${placeFilterAvailable(codes) ? "" : "disabled"}>Map these ${what} alone</button>
      <button id="countries-show" class="btn btn-small btn-ghost" type="button" ${species.length ? "" : "disabled"}>Show these species everywhere</button>
      <button id="countries-csv" class="btn btn-small btn-ghost" type="button">Download list (CSV)</button>
    </div>
    <p class="muted-note">${placeFilterAvailable(codes) ? `“Map these ${what} alone” shows only the records made in them (you can fade the rest in instead).`
      : `Showing places alone needs a newer build of this map.`} “Show these species everywhere” highlights the species listed below wherever they were recorded.</p>
    <section class="report-section">
      <h3>Species <span class="muted">(${species.length} of ${inMode.length} ${escapeHtml(COUNTRY_MODE_LABELS[r.mode].toLowerCase())})</span></h3>
      <div class="checklist-controls">
        <select id="report-mode" aria-label="Which species">
          ${Object.entries(COUNTRY_MODE_LABELS).map(([k, v]) => `<option value="${k}"${r.mode === k ? " selected" : ""}>${escapeHtml(v)}</option>`).join("")}
        </select>
        <input id="report-q" type="search" placeholder="Filter by name or family" value="${escapeHtml(r.query)}" aria-label="Filter species" />
        <select id="report-iucn" aria-label="IUCN category">
          <option value="">All categories</option>
          <option value="threatened"${r.iucn === "threatened" ? " selected" : ""}>Threatened (CR, EN, VU)</option>
        </select>
        <select id="report-sort" aria-label="Sort species">
          <option value="count"${r.sort === "count" ? " selected" : ""}>Most records</option>
          <option value="name"${r.sort === "name" ? " selected" : ""}>Name</option>
          <option value="family"${r.sort === "family" ? " selected" : ""}>Family</option>
          <option value="iucn"${r.sort === "iucn" ? " selected" : ""}>Most threatened</option>
        </select>
      </div>
      <div class="table-scroll"><table class="species-table">
        <thead><tr><th>Species</th><th>IUCN</th>${head}<th class="num">Records</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="${perCountry ? codes.length + 3 : 4}" class="muted-note">No species match.</td></tr>`}</tbody>
      </table></div>
      ${apartHtml(apart.map((sp: any) => ({ name: sp.name, count: Number(sp.count || 0), why: doubt.get(String(sp.key))! })), Boolean(r.apart), escapeHtml)}
    </section>
    ${otherMapsSectionHtml()}
    <section class="report-section method-notes">
      <h3>About these numbers</h3>
      <p class="muted-note">Countries are GBIF's interpreted country code for each record (ISO 3166-1)${anyState ? `; states and
        provinces are the Natural Earth first-level division of that country containing the record (or the nearest within a few km)` : ""}.
        Records are added up across the chosen ${what}; a species counts once however many of them it is in. Counts include only records in this
        release. Cite: GBIF.org occurrence download <a href="https://doi.org/${escapeHtml(doi)}" target="_blank" rel="noopener noreferrer">doi:${escapeHtml(doi)}</a>.</p>
    </section>`;
  fillOtherMapsForCountries(codes);
  bindApart(r);
  body.querySelectorAll("[data-cr-one]").forEach((b: any) => b.addEventListener("click", () => openCountryReport(b.getAttribute("data-cr-one"))));
  getEl("report-mode")?.addEventListener("change", (e: any) => {
    r.mode = e.target.value;
    renderReport();
  });
  getEl("report-q")?.addEventListener("input", (e: any) => {
    r.query = e.target.value;
    rerenderReportKeepingFocus("report-q");
  });
  getEl("report-iucn")?.addEventListener("change", (e: any) => {
    r.iucn = e.target.value;
    renderReport();
  });
  getEl("report-sort")?.addEventListener("change", (e: any) => {
    r.sort = e.target.value;
    renderReport();
  });
  getEl("countries-place")?.addEventListener("click", () => setPlaceFilter(codes, "only", true));
  getEl("countries-show")?.addEventListener("click", () => {
    const keys = countriesReportSpecies(r).map((sp: any) => sp.key);
    applySelection({ kind: "country", label: countriesTitle(names, 2), detail: `${keys.length} species`, speciesKeys: keys, norm: "", bbox: cb.bbox } as any);
  });
  getEl("countries-csv")?.addEventListener("click", () => {
    const title2 = `Species in ${countriesTitle(codes.map((c) => placeName(c, true)), 4)} (${COUNTRY_MODE_LABELS[r.mode].toLowerCase()})`;
    const csv = combinedCsv(countriesReportSpecies(r), codes, { title: title2, version: state.manifest?.current_version, doi });
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), exportFileName(`species ${countriesTitle(names, 3)}`, "csv", new Date()));
  });
}

/** "In other maps" placeholder; fillOtherMapsForCountries fills it. Empty when there is only one map. */
function otherMapsSectionHtml(): string {
  const others = state.datasets.filter((d: any) => !state.dataset || d.id !== state.dataset.id);
  if (!others.length) return "";
  return `<section class="report-section" id="xmap-countries"><h3>In other maps</h3><p class="muted-note">Looking in the other maps…</p></section>`;
}

async function otherCountriesDoc(d: any): Promise<any> {
  if (state.otherCountries.has(d.id)) return state.otherCountries.get(d.id);
  let doc: any = null;
  try {
    const m: any = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, d.manifest_path), 8000);
    const spec = m && m.layers && m.layers.countries;
    if (spec && spec.path) doc = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, spec.path), 10000);
    const st = m && m.layers && m.layers.states; // 2026-12-12: states and provinces, when that map has them
    if (doc && st && st.path) {
      try {
        doc = mergePlaces(doc, await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, st.path), 15000));
      } catch (_err) {
        // countries alone still answer for countries
      }
    }
  } catch (_err) {
    doc = null;
  }
  state.otherCountries.set(d.id, doc);
  return doc;
}

/** Which other maps have records in these countries, with a link that opens the same report there. */
async function fillOtherMapsForCountries(codes: string[]): Promise<void> {
  const others = state.datasets.filter((d: any) => !state.dataset || d.id !== state.dataset.id);
  if (!others.length) return;
  const wanted = codes.join(",");
  const [lite, ...docs] = await Promise.all([loadSpeciesLite(), ...others.map((d: any) => otherCountriesDoc(d))]);
  const r = state.report;
  const current = r && (r.kind === "countries" ? r.codes.join(",") : r.kind === "country" ? r.country.code : "");
  const box = getEl("xmap-countries");
  if (!box || current !== wanted) return; // the report changed meanwhile
  const lines: string[] = [];
  others.forEach((d: any, i: number) => {
    const strays = new Map<string, Map<string, string>>(((docs[i] && docs[i].countries) || []).filter((c: any) => codes.includes(String(c.code)))
      .map((c: any) => [String(c.code), doubtfulInPlace(c.species || [], c.kind === "state" ? c.country : String(c.code), lite)]));
    const sum = otherMapSummary(docs[i], codes, 3, (key, code) => Boolean(strays.get(code)?.has(key)));
    if (!sum) return;
    const params = new URLSearchParams({ dataset: d.id });
    if (sum.codes.length === 1) {
      params.set("report", "country");
      params.set("country", sum.codes[0]);
    } else {
      params.set("report", "countries");
      params.set("countries", sum.codes.join(","));
    }
    lines.push(`<li><strong>${escapeHtml(d.title || d.id)}</strong>: ${escapeHtml(sum.species.toLocaleString("en-US"))} species,
      ${escapeHtml(sum.records.toLocaleString("en-US"))} records${sum.top.length ? ` <span class="muted-note">(most recorded: ${sum.top.map((n) => `<em>${escapeHtml(n)}</em>`).join(", ")})</span>` : ""}
      · <a href="?${escapeHtml(params.toString())}">Open in that map</a></li>`);
  });
  box.innerHTML = `<h3>In other maps</h3><p><a href="${escapeHtml(placePageUrl(codes))}">All fishes here on one page</a></p>` + (lines.length
    ? `<ul class="xmap-list">${lines.join("")}</ul>`
    : `<p class="muted-note">None of the other maps has records here.</p>`);
}

// --- Choropleth domain, legend and level note ---------------------------------------------------

function activeLevelKey(): string {
  const map = state.mapInstance;
  const zoom = map ? map.getZoom() : 0;
  return levelAtZoom(state.levelRanges, zoom) || (state.levels.find((l) => l.primary)?.key ?? "");
}

function updateMonthlyChoropleth(mm: any): void {
  const map = state.mapInstance;
  const keys = monthlyLevels(state.manifest);
  const feats: any[] = [];
  for (const levelKey of Object.keys(state.levelLayers)) {
    state.metricDomains[`${levelKey}:${mm.id}`] = [0, 1];
    if (!keys.includes(levelKey)) continue;
    const layers = state.levelLayers[levelKey].fill.filter((id: string) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
    if (!layers.length) continue;
    try {
      feats.push(...map.queryRenderedFeatures({ layers }));
    } catch (_err) {
      // Style not ready yet: the next idle event retries.
    }
  }
  if (mm.kind === "monthly" && state.monthScale === "tropical" && mm.prefix === "env_t") {
    state.monthBands[mm.id] = TROPICAL_BANDS; // 2026-12-14: fixed, the same in every month and view
  } else if (mm.kind === "monthly" && (state.monthScale !== "lock" || !state.monthBands[mm.id])) {
    // 2026-12-13: "month" stretches the colours over the chosen month only (more contrast within one season)
    const vals = state.monthScale === "month" ? oneMonthValues(feats, mm.prefix, state.monthIndex) : monthlyValues(feats, mm.prefix);
    if (vals.length) state.monthBands[mm.id] = bandsFromValues(vals, mm.ramp, mm.unit);
  }
  applyBasinPaint();
}

/** Re-apply the basin fill for every level (cheap; used by month steps and playback). */
/** Basin outlines: dark over a colouring; softer and thinner when basins are outlines only (2026-12-13), so the
 * terrain and rivers underneath stay readable. */
function bareBasins(): boolean {
  return !state.spread.on && !selectedMonthly() && metricById(state.selectedMetric).kind === "none";
}

/** 2026-12-15: whether coarser levels' borders are drawn over the finer level (automatic level switching, two or
 * more levels): the finest level's own outlines are then lighter, nested inside the darker ones. */
function nestedOutlines(): boolean {
  return state.showBasins && metricLevelMode() === "auto" && Object.keys(parentOutlineRanges(state.levels, state.levelRanges)).length > 0;
}

function outlinePaint(level: number): { color: string; width: any } {
  const bare = bareBasins();
  if (state.spread.on && level === Number(state.spread.level)) return spreadOutline(state.spread.basins, state.spread.until, bare ? "#3d5a73" : "#0b2538");
  if (level >= 7 && nestedOutlines()) {
    // small catchments inside the darker sub-basin and major-basin borders
    return { color: bare ? "#7d93a6" : "#4b6478", width: ["interpolate", ["linear"], ["zoom"], 6, 0.3, 12, 0.9] };
  }
  // 2026-12-15: under a colouring thinner (the colours already show where basins meet); was up to 1.4
  const lo = level <= 3 ? 0.8 : 0.3, hi = level <= 3 ? 2.2 : bare ? 1.4 : 1.0;
  return bare
    ? { color: "#3d5a73", width: ["interpolate", ["linear"], ["zoom"], 2, lo * 0.8, 10, hi * 0.65] }
    : { color: "#0b2538", width: ["interpolate", ["linear"], ["zoom"], 2, lo, 10, hi] };
}

/** 2026-12-15: outline opacity: the reader's setting (Layer transparency), softer under a colouring, and fading
 * past the last zoom the level's tiles have detail for, where its shapes would be stretched into straight cuts
 * (to nothing under a colouring, whose fills still show the basins; to a faint line for outlines only). */
function outlineOpacity(levelKey: string): any {
  const o = Number(state.opacity.outlines);
  const base = Number.isFinite(o) ? o : 1;
  const bare = bareBasins();
  const lvl = state.levels.find((l) => l.key === levelKey);
  const last = lvl && Number.isFinite(Number(lvl.maxZoom)) ? Number(lvl.maxZoom) : 10;
  const top = base * (bare ? 1 : 0.6);
  return ["interpolate", ["linear"], ["zoom"], last + 1, top, last + 3, top * (bare ? 0.35 : 0)];
}

/** 2026-12-15: the darker borders of the coarser levels over the finer one (nested outlines, front-end version;
 * a cleaner version from one set of border lines is planned for the next shared base). Drawn from each coarser
 * level's own tiles and filters, only at the zooms parentOutlineRanges gives, fading out past their detail. */
function applyParentOutlines(): void {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return;
  if (!styleReady(map, "parent-outlines", applyParentOutlines)) return; // 2026-12-19
  for (const l of styleLayers(map).filter((x: any) => /^parent-line-/.test(x.id))) map.removeLayer(l.id);
  if (!state.showBasins || metricLevelMode() !== "auto") return;
  const ranges = parentOutlineRanges(state.levels, state.levelRanges);
  const before = styleLayers(map).find((l: any) => l.type === "circle" || l.type === "symbol")?.id;
  const bare = bareBasins();
  const o = Number(state.opacity.outlines);
  const top = (Number.isFinite(o) ? o : 1) * (bare ? 0.9 : 0.75);
  for (const key of Object.keys(ranges)) {
    const lvl = state.levels.find((l) => l.key === key);
    const entry = state.levelLayers[key];
    if (!lvl || !entry) continue;
    const last = Number.isFinite(Number(lvl.maxZoom)) ? Number(lvl.maxZoom) : 14;
    const wide = lvl.level <= 3;
    entry.outline.forEach((outlineId: string, i: number) => {
      const layer = map.getLayer(outlineId);
      if (!layer) return;
      const z = intersectZoom(ranges[key], state.partZoom[outlineId] || [0, 24]);
      if (z[1] <= z[0]) return;
      const filter = map.getFilter(outlineId);
      map.addLayer({ id: `parent-line-${key}-${i}`, type: "line", source: layer.source, "source-layer": layer.sourceLayer,
        minzoom: z[0], maxzoom: z[1], ...(filter ? { filter } : {}),
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": bare ? "#2c4a63" : "#0b2538",
          "line-width": ["interpolate", ["linear"], ["zoom"], 4, wide ? 1.6 : 1.0, 10, wide ? 3.0 : 1.8],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], last + 1, top, last + 2, 0] } }, before);
    });
  }
}

function applyOutlineStyle(): void {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return;
  for (const levelKey of Object.keys(state.levelLayers)) {
    const lvl = state.levels.find((l) => l.key === levelKey);
    const o = outlinePaint(lvl ? lvl.level : 6);
    for (const id of state.levelLayers[levelKey].outline) {
      if (!map.getLayer(id)) continue;
      map.setPaintProperty(id, "line-color", o.color);
      map.setPaintProperty(id, "line-width", o.width);
      map.setPaintProperty(id, "line-opacity", outlineOpacity(levelKey));
    }
  }
}

function applyBasinPaint(): void {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return;
  applyOutlineStyle();
  for (const levelKey of Object.keys(state.levelLayers)) {
    for (const id of state.levelLayers[levelKey].fill) {
      if (map.getLayer(id)) map.setPaintProperty(id, "fill-color", levelFillExpression(levelKey));
    }
  }
  renderChoroplethLegend();
  renderClimateControls();
  scheduleUrlSync();
}

/** 2026-12-20: the basin card's freshwater ecoregion line (from the tiles' env_ecoregion), linked to feow.org. */
function ecoregionLineHtml(id: unknown): string {
  const name = feowName(id);
  if (!name) return "";
  const url = `https://www.feow.org/ecoregions/details/${encodeURIComponent(String(Number(id)))}`;
  return `<div class="muted-note huc8-box">Freshwater ecoregion: <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(name)} ↗</a> <span class="muted">(${escapeHtml(feowAbout(id))})</span></div>`;
}

/** 2026-12-20: the ecoregions on screen, largest first, for the legend (set by syncEcoregionLabels). */
let ecoregionsInView: { id: number; name: string }[] = [];

/** 2026-12-19: with "Freshwater ecoregions" chosen, each ecoregion among the basins on screen is named at the centre
 * of its basins in view (recomputed as the map moves); hidden for every other colouring. */
function syncEcoregionLabels(map: any): void {
  const on = state.selectedMetric === "env_ecoregion" && !state.spread.on;
  const empty = { type: "FeatureCollection", features: [] as any[] };
  if (!on) {
    const src = map.getSource && map.getSource("feow-labels");
    if (src) src.setData(empty);
    return;
  }
  const layers = (state.mapLayerIds.basinsFill || []).filter((id: string) => map.getLayer(id));
  if (!layers.length) return;
  let feats: any[] = [];
  try { feats = map.queryRenderedFeatures(undefined, { layers }); } catch (_err) { feats = []; }
  if (!feats.length) { map.once("idle", () => { if (state.selectedMetric === "env_ecoregion") syncEcoregionLabels(map); }); }
  const items: { id: number; box: number[] }[] = [];
  for (const f of feats) {
    const id = Number(f.properties && f.properties.env_ecoregion);
    if (!id || !f.geometry) continue;
    let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
    const walk = (c: any) => { if (typeof c[0] === "number") { w = Math.min(w, c[0]); e = Math.max(e, c[0]); s = Math.min(s, c[1]); n = Math.max(n, c[1]); } else c.forEach(walk); };
    walk(f.geometry.coordinates);
    if (Number.isFinite(w)) items.push({ id, box: [w, s, e, n] });
  }
  const pts = ecoregionLabelPoints(items);
  ecoregionsInView = pts.map((p) => ({ id: p.id, name: p.name }));
  renderEcoregionLegend();
  const data = { type: "FeatureCollection", features: pts.map((p) => ({
    type: "Feature", geometry: { type: "Point", coordinates: [p.lon, p.lat] }, properties: { name: p.name } })) };
  if (!map.getSource("feow-labels")) map.addSource("feow-labels", { type: "geojson", data });
  else map.getSource("feow-labels").setData(data);
  if (!map.getLayer("feow-labels")) {
    map.addLayer({ id: "feow-labels", type: "symbol", source: "feow-labels",
      layout: { "text-field": ["get", "name"], "text-size": ["interpolate", ["linear"], ["zoom"], 2, 11, 7, 14], "text-font": LETTER_FONT,
        "text-max-width": 9, "text-padding": 6 },
      paint: { "text-color": "#1f2937", "text-halo-color": "#ffffff", "text-halo-width": 1.8 } });
  }
}

function ecoregionLegendHtml(metric: any): string {
  const colours: string[] = ECOREGION_COLOURS; // the colours the map draws with (report.ts), not the lifted legend copy
  const fv = focusedValue();
  const shown = ecoregionsInView.slice(0, 10);
  const more = ecoregionsInView.length - shown.length;
  const list = shown.length
    ? `<ul class="legend-bands lf-list">${shown.map((e) => `<li class="lf-item${fv === e.id ? " active" : fv !== null ? " dim" : ""}" data-lfocus="${e.id}" role="button" tabindex="0" aria-pressed="${fv === e.id}" title="Show only this ecoregion"><span class="legend-swatch" style="background:${escapeHtml(colours[e.id % colours.length])}"></span>${escapeHtml(e.name)} <a href="https://www.feow.org/ecoregions/details/${e.id}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(e.name)} on feow.org">↗</a></li>`).join("")}${more > 0 ? `<li class="muted">and ${more} more on screen</li>` : ""}</ul>`
    : `<div class="legend-strip">${colours.map((c) => `<span class="legend-swatch" style="background:${escapeHtml(c)}"></span>`).join("")}</div>`;
  return `<div class="legend-title">${escapeHtml(metric.label)}${shown.length ? " on screen" : ""}${fv !== null ? ` <button type="button" class="link-btn lf-all" data-lfocus="all">Show all</button>` : ""}</div>${list}
    <div class="legend-about">${escapeHtml(metric.about || "")}</div>
    ${metric.source ? `<div class="legend-sub">${escapeHtml(metric.source)}</div>` : ""}`;
}

/** Refresh the legend's ecoregion list in place (labels move with the map; the rest of the legend does not). */
function renderEcoregionLegend(): void {
  const el = getEl("hud-legend");
  const metric = METRICS.find((m) => m.id === "env_ecoregion");
  if (!el || !metric || state.selectedMetric !== "env_ecoregion" || el.classList.contains("hidden")) return;
  el.innerHTML = ecoregionLegendHtml(metric);
}

function updateChoropleth(): void {
  syncProvenance();
  refreshBasinSpark(); // 2026-12-20: the card's bars follow the colouring and the month
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return;
  syncEcoregionLabels(map); // 2026-12-19
  if (state.selectedMetric !== "sparse_records" || state.spread.on) clearGapLayer();
  else void syncGapLayer();
  applyOutlineStyle();
  if (state.spread.on && !storyGround) {
    applyBasinPaint();
    return;
  }
  const mm = selectedMonthly();
  if (mm) {
    updateMonthlyChoropleth(mm);
    return;
  }
  const metric = metricById(state.selectedMetric);
  if (metric.kind === "none") { // 2026-12-13: outlines only
    for (const levelKey of Object.keys(state.levelLayers)) {
      for (const id of state.levelLayers[levelKey].fill) if (map.getLayer(id)) map.setPaintProperty(id, "fill-color", levelFillExpression(levelKey));
    }
    renderChoroplethLegend();
    return;
  }
  // fixed bands, and nothing to read from the tiles. 2026-12-25: the survey gaps too: their key never showed
  if (overEveryMap(metric.id) || metric.id === "sparse_records") {
    for (const levelKey of Object.keys(state.levelLayers)) state.metricDomains[`${levelKey}:${metric.id}`] = [0, 1];
    applyBasinPaint();
    return;
  }
  const divisor = metric.envKey ? envDivisor(state.manifest, metric.envKey) : 1;
  for (const levelKey of Object.keys(state.levelLayers)) {
    const layers = state.levelLayers[levelKey].fill.filter((id: string) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
    if (!layers.length) continue;
    let feats: any[] = [];
    try {
      feats = map.queryRenderedFeatures({ layers });
    } catch (_err) {
      feats = [];
    }
    if (!feats.length) continue;
    const seen = new Set<string>();
    const values: number[] = [];
    for (const f of feats) {
      const p = f.properties || {};
      const id = String(p.hybas_id ?? f.id ?? "");
      if (seen.has(id)) continue;
      seen.add(id);
      const raw = p[metric.id];
      if (raw === undefined || raw === null || raw === "") continue;
      if (Number(raw) <= -999) continue; // BasinATLAS no-data
      values.push(Number(raw) / divisor);
    }
    if (!values.length) continue;
    state.metricDomains[`${levelKey}:${metric.id}`] = metricDomain(values, metric.kind);
    for (const id of state.levelLayers[levelKey].fill) {
      if (map.getLayer(id)) map.setPaintProperty(id, "fill-color", levelFillExpression(levelKey));
    }
  }
  renderChoroplethLegend();
}

/** 2026-12-15: what a climate match or the downstream screen shades, for the on-map key, map pictures and reports
 * (they said "basins: Outlines only" over an orange climate match). Null when neither is shown. */
function traceKey(): { label: string; stops: { color: string; label: string }[]; caption: string } | null {
  const t = state.trace;
  if (!t.ids.length) return null;
  if (t.kind === "climate") return { label: "Climate alike (exploratory)", stops: [{ color: SOURCE_COLOR, label: "climate from" }, { color: RECORDED_COLOR, label: "other records" },
    { color: SCORE_COLORS[10], label: "10" }, { color: SCORE_COLORS[8], label: "8" }, { color: SCORE_COLORS[6], label: "6" }],
    caption: `Shaded: basins with no record yet scored by how close their climate is to the basins it was taken from (dark blue), ${cm.min} or more out of 10; other basins with records in purple.` };
  if (t.kind === "risk") return { label: "Downstream at risk", stops: [{ color: RISK_SOURCE, label: "source" }, { color: RISK_COLORS[0], label: "next" },
    { color: RISK_COLORS[4], label: "far" }, { color: RISK_RECORDED, label: "already recorded" },
    ...(t.dams && t.dams.dams.length ? [{ color: DAM_COLOR, label: "dam (dot)" }] : [])],
    caption: `Shaded: basins downstream of those with records, darker nearer the source basins; basins already with records in their own color.${t.dams && t.dams.dams.length ? ` Blue dots: dams on the way (${DAMS_CREDIT}).` : ""}` };
  return null;
}

function renderChoroplethLegend(): void {
  mapInWords();
  const el = getEl("hud-legend");
  if (!el) return;
  if (!state.usingMapLibre || !state.showBasins || !state.levels.length) {
    el.classList.add("hidden");
    return;
  }
  if (state.spread.on && !storyGround) {
    el.classList.remove("hidden");
    el.innerHTML = spreadLegendHtml();
    return;
  }
  // 2026-12-15: while a climate match or the downstream screen colours basins, the key says so (it read "outlines")
  const tk = traceKey();
  if (tk) {
    el.classList.remove("hidden", "outline-key");
    el.innerHTML = `<div class="legend-trace"><strong>${escapeHtml(tk.label)}</strong> <span class="risk-legend">${tk.stops.map((st) =>
      `<span><i style="background:${st.color}"></i>${escapeHtml(st.label)}</span>`).join("")}</span></div>`;
    return;
  }
  const metric = displayMetric();
  el.classList.toggle("legend-richness", overEveryMap(metric.id));
  el.classList.toggle("legend-words", metric.id === FISH_STUDIED || metric.id === FISH_PRIORITY); // too long for two columns
  el.classList.toggle("outline-key", metric.kind === "none");
  if (metric.kind === "none") {
    // 2026-12-13: outlines only: a small key and where to colour them. 2026-12-15: one line, a line sample (the square
    // read as a checkbox); hidden on phones, where the outlines need no key (styles.css .outline-key)
    const where = !embedMode ? "Map layers" : embedLayers ? "Layers" : ""; // embeds without Layers have no panel to point to
    el.classList.remove("hidden");
    el.innerHTML = `<div class="legend-outline"><span class="legend-outline-swatch" aria-hidden="true"></span>
      <span><strong>River basins</strong>: outlines${where ? ` · color them under ${escapeHtml(where)}` : ""}</span></div>`;
    return;
  }
  const key = activeLevelKey();
  const domain = state.metricDomains[`${key}:${metric.id}`];
  if (!domain) {
    el.classList.add("hidden");
    return;
  }
  const stops = legendStops(metric, domain);
  el.classList.remove("hidden");
  if (metric.id === "env_ecoregion" && metric.bands) { // 2026-12-20: the ecoregions on screen, by name and colour
    setTimeout(keepKeyClear, 0);
    el.innerHTML = ecoregionLegendHtml(metric);
    return;
  }
  if (metric.kind === "bands") {
    const sparse = metric.id === "sparse_records";
    const term = (metric as any).term;
    const plain = sparse || term ? `<div class="legend-sub">${escapeHtml(sparse ? LAYER_HINTS.sparse_records : term.charAt(0).toUpperCase() + term.slice(1))}</div>` : ""; // 2026-12-22
    setTimeout(keepKeyClear, 0); // 2026-12-14
    const canFocus = focusable(metric); // 2026-12-20: click a band or class to pick out its basins
    const fv = focusedValue();
    el.innerHTML = `<div class="legend-title">${escapeHtml(metric.label)}${canFocus && fv !== null ? ` <button type="button" class="link-btn lf-all" data-lfocus="all">Show all</button>` : ""}</div>${plain}
      <ul class="legend-bands${canFocus ? " lf-list" : ""}"${canFocus ? ' role="group" aria-label="Classes: choose one to show only it"' : ""}>${stops.map((st: any, i: number) => canFocus
        ? `<li class="lf-item${fv === i ? " active" : fv !== null ? " dim" : ""}" data-lfocus="${i}" role="button" tabindex="0" aria-pressed="${fv === i}" title="Show only these basins"><span class="legend-swatch" style="background:${escapeHtml(st.color)}"></span>${escapeHtml(st.label)}</li>`
        : `<li><span class="legend-swatch" style="background:${escapeHtml(st.color)}"></span>${escapeHtml(st.label)}</li>`).join("")}
        ${sparse ? gapLegendHtml(canFocus ? ' role="none"' : "") : overEveryMap(metric.id) || stops.some((st: any) => st.label === "No data") ? "" : `<li${canFocus ? ' role="none"' : ""}><span class="legend-swatch" style="background:#e5e7eb"></span>No data</li>`}</ul>
      ${metric.about ? `<div class="legend-about">${escapeHtml(metric.about)}</div>` : ""}
      ${metric.source ? `<div class="legend-sub">${escapeHtml(metric.source)}</div>` : ""}
      ${metric.id === ALL_FISHES && !embedMode ? `<button type="button" class="link-btn" id="legend-study">See how well studied each basin is</button><br>` : ""}
      ${onOpeningView() && !embedMode ? `<button type="button" class="link-btn" id="legend-records">Choose one group to see its records as dots</button>` : ""}`;
    getEl("legend-records")?.addEventListener("click", openMapPicker);
    getEl("legend-study")?.addEventListener("click", () => chooseOption("select-metric", FISH_STUDIED));
    if (sparse) {
      getEl("gap-list")?.addEventListener("click", () => void openGapList());
      void syncGapLayer();
    }
    return;
  }
  setTimeout(keepKeyClear, 0); // 2026-12-14
  el.innerHTML = `<div class="legend-title">${escapeHtml(legendTitle(metric))}</div>
    <div class="legend-ramp" style="background:linear-gradient(90deg, ${stops.map((st: any) => st.color).join(", ")})"></div>
    <div class="legend-labels">${stops.map((st: any) => `<span>${escapeHtml(st.label)}</span>`).join("")}</div>
    <div class="legend-sub">${(metric as any).term ? `${escapeHtml((metric as any).term.charAt(0).toUpperCase() + (metric as any).term.slice(1))}; ` : ""}${LEGEND_NOTES[metric.id] ? `${escapeHtml(LEGEND_NOTES[metric.id])}; ` : ""}${metric.kind === "count" ? `darker means more ${escapeHtml(metric.unit)} (log scale), ` : ""}basins in view</div>
    ${metric.kind === "count" && livebearersHidden() ? `<div class="legend-sub">Basin colors still count livebearers.</div>` : ""}
    ${fadeSwitchHtml()}
    ${metric.about ? `<div class="legend-about">${escapeHtml(metric.about)}</div>` : ""}
    ${metric.source ? `<div class="legend-sub">${escapeHtml(metric.source)}</div>` : ""}`;
}

function renderLevelNote(): void {
  const note = getEl("basin-level-note");
  if (!note || !state.levels.length) return;
  const key = activeLevelKey();
  const lvl = state.levels.find((l) => l.key === key);
  const range = state.levelRanges[key];
  if (state.levelMode !== "auto" && range && state.mapInstance && state.mapInstance.getZoom() < range[0]) {
    note.textContent = `Zoom in to see ${lvl ? levelLabel(lvl.level).toLowerCase() : "this level"} (from zoom ${range[0]}).`;
    return;
  }
  const monthlyNote = selectedMonthly() && state.levels.some((l) => !monthlyLevels(state.manifest).includes(l.key))
    ? " Monthly climate is stored for levels 3 and 6, so small catchments show their level 6 sub-basin." : "";
  note.textContent = lvl ? `Showing ${levelLabel(lvl.level).toLowerCase()}.${monthlyNote}` : "";
}

// --- Stage 12b: month slider, playback, scale lock and season controls ---------------------------

// 2026-12-13: one-click colourings beside the menu (only those this map can show)
const QUICK_COLOURS: [string, string][] = [["none", "Outlines"], [ALL_FISHES, "All fishes"], ["env_precip_mm", "Rainfall"], ["env_air_temp_c", "Temperature"],
  ["env_elevation_m", "Elevation"], [FISH_STUDIED, "How well studied"], [FISH_NARROW, "Found almost nowhere else"], [FISH_PRIORITY, "Where to protect"], ["occurrence_count", "Records"], ["species_count", "Species"]];

// --- 2026-12-20: the "Colour basins by" picker (layerpicker.ts) -----------------------------------------------------

/** The picker's groups, read from the <select> (its optgroups and options, as populateBasinControls built them). */
function layerPickerGroups(sel: HTMLSelectElement): PickerGroup[] {
  const item = (o: HTMLOptionElement) => {
    const m: any = METRICS.find((x) => x.id === o.value);
    const mm: any = MONTHLY_METRICS.find((x) => x.id === o.value);
    const colors: string[] = m ? (m.bands ? m.bands.colors : m.ramp) : mm ? mm.ramp : [];
    return { id: o.value, label: o.textContent || o.value, hint: LAYER_HINTS[o.value] || "", swatch: swatchCss(colors, Boolean(m && m.bands)) };
  };
  const out: PickerGroup[] = [];
  for (const child of Array.from(sel.children) as any[]) {
    if (child.tagName === "OPTGROUP") out.push({ label: child.label, items: (Array.from(child.children) as HTMLOptionElement[]).map(item) });
    else if (child.tagName === "OPTION") out.push({ label: "", items: [item(child)] });
  }
  if (onOpeningView()) for (const g of out) g.items = g.items.filter((it) => !countsOneMap(it.id)); // they would count the killifish
  return out;
}

function updateLayerPickerButton(): void {
  const btn = getEl("layer-picker-btn");
  const sel = getEl("select-metric") as HTMLSelectElement | null;
  if (!btn || !sel) return;
  const o = sel.options[sel.selectedIndex];
  btn.querySelector(".lp-current")!.textContent = o ? o.textContent || "" : "Choose";
}

function setupLayerPicker(sel: HTMLSelectElement): void {
  if (getEl("layer-picker-btn")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "layer-picker-btn";
  btn.className = "layer-picker-btn";
  btn.setAttribute("aria-haspopup", "listbox");
  btn.setAttribute("aria-expanded", "false");
  btn.innerHTML = `<span class="lp-current">Choose</span><span aria-hidden="true">▾</span>`;
  const pop = document.createElement("div");
  pop.id = "layer-picker";
  pop.className = "layer-picker hidden";
  pop.setAttribute("role", "listbox");
  pop.setAttribute("aria-label", "Color basins by");
  sel.classList.add("sr-only"); // kept for the code; the button beside it does the same for keyboards and screen readers
  sel.tabIndex = -1;
  sel.setAttribute("aria-hidden", "true");
  sel.parentElement?.insertBefore(btn, sel);
  sel.parentElement?.insertBefore(pop, sel);
  const close = (focusBtn = false) => {
    pop.classList.add("hidden");
    btn.setAttribute("aria-expanded", "false");
    document.body.classList.remove("layer-picker-open");
    if (focusBtn) btn.focus();
  };
  const open = () => {
    pop.innerHTML = `<div class="lp-head"><strong>Color basins by</strong><button type="button" class="link-btn" data-lp-close aria-label="Close">✕</button></div>`
      + pickerHtml(layerPickerGroups(sel), sel.value)
      + (onOpeningView() ? `<p class="muted-note lp-note">Colors that count the records of one group appear once its map is chosen.</p>` : "");
    pop.classList.remove("hidden");
    btn.setAttribute("aria-expanded", "true");
    document.body.classList.add("layer-picker-open"); // folds the embed's legend card while open
    (pop.querySelector(".lp-item.active") || pop.querySelector(".lp-item"))?.scrollIntoView({ block: "nearest" });
    (pop.querySelector(".lp-item.active") as HTMLElement | null || pop.querySelector(".lp-item") as HTMLElement | null)?.focus();
  };
  btn.addEventListener("click", () => (pop.classList.contains("hidden") ? open() : close()));
  pop.addEventListener("click", (e: any) => {
    if (e.target.closest("[data-lp-close]")) { close(true); return; }
    const it = e.target.closest("[data-lp]");
    if (!it) return;
    sel.value = String(it.getAttribute("data-lp"));
    sel.dispatchEvent(new Event("change"));
    close(true);
  });
  pop.addEventListener("keydown", (e: any) => {
    const items = Array.from(pop.querySelectorAll(".lp-item")) as HTMLElement[];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === "ArrowDown") { e.preventDefault(); items[Math.min(items.length - 1, i + 1)]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[Math.max(0, i - 1)]?.focus(); }
  });
  document.addEventListener("click", (e: any) => {
    if (!pop.classList.contains("hidden") && !pop.contains(e.target) && !btn.contains(e.target)) close();
  });
  updateLayerPickerButton();
}

function renderColourQuick(): void {
  updateLayerPickerButton(); // 2026-12-20
  const box = getEl("colour-quick");
  const sel = getEl("select-metric");
  if (!box || !sel) return;
  const have = new Set([...sel.options].map((o: any) => o.value));
  const items = QUICK_COLOURS.filter(([id]) => have.has(id) && !(onOpeningView() && countsOneMap(id)));
  if (box.dataset.ids !== items.map(([id]) => id).join(",")) {
    box.dataset.ids = items.map(([id]) => id).join(",");
    box.innerHTML = items.map(([id, label]) => `<button type="button" class="colour-chip" data-colour="${id}">${escapeHtml(label)}</button>`).join("");
    box.querySelectorAll("[data-colour]").forEach((b: any) => b.addEventListener("click", () => {
      sel.value = b.dataset.colour;
      sel.dispatchEvent(new Event("change"));
    }));
  }
  box.querySelectorAll("[data-colour]").forEach((b: any) => b.setAttribute("aria-pressed", String(b.dataset.colour === state.selectedMetric)));
  syncQuickShades();
}

function renderClimateControls(): void {
  renderColourQuick();
  const box = getEl("climate-controls");
  if (!box) return;
  const mm = selectedMonthly();
  box.classList.toggle("hidden", !mm);
  if (!mm) return;
  const monthly = mm.kind === "monthly";
  getEl("month-controls")?.classList.toggle("hidden", !monthly);
  getEl("season-controls")?.classList.toggle("hidden", monthly);
  const slider = getEl("month-slider");
  if (slider) slider.value = String(state.monthIndex + 1);
  const label = getEl("month-label");
  if (label) label.textContent = MONTH_NAMES[state.monthIndex];
  const play = getEl("month-play");
  if (play) {
    play.textContent = state.playTimer ? "Pause" : "Play";
    play.setAttribute("aria-pressed", state.playTimer ? "true" : "false");
  }
  const scale = getEl("month-scale");
  const tropOpt = getEl("month-scale-tropical");
  if (tropOpt) tropOpt.hidden = mm.prefix !== "env_t"; // 2026-12-14: temperature only
  if (scale) scale.value = state.monthScale === "tropical" && mm.prefix !== "env_t" ? "auto" : state.monthScale;
  const th = getEl("season-threshold");
  if (th && mm.season && document.activeElement !== th) th.value = String(state.seasonThreshold[mm.season]);
  const thLabel = getEl("season-threshold-label");
  if (thLabel && mm.season) thLabel.textContent = mm.season === "dry" ? "Dry month: rainfall at most (mm)" : "Rainy month: rainfall at least (mm)";
  const measure = getEl("season-measure");
  if (measure) measure.value = state.seasonMeasure;
}

function stopPlayback(): void {
  if (state.playTimer) clearInterval(state.playTimer);
  state.playTimer = null;
}

function setMonth(index: number): void {
  state.monthIndex = ((index % 12) + 12) % 12;
  if (state.monthScale === "month") updateChoropleth(); // the scale follows the month
  else applyBasinPaint();
  refreshBasinSpark(); // 2026-12-20: the card's marked month follows the map's (staging test E4)
}

function bindClimateControls(): void {
  getEl("month-slider")?.addEventListener("input", (e: any) => {
    stopPlayback();
    setMonth(Number(e.target.value) - 1);
  });
  getEl("month-prev")?.addEventListener("click", () => {
    stopPlayback();
    setMonth(state.monthIndex - 1);
  });
  getEl("month-next")?.addEventListener("click", () => {
    stopPlayback();
    setMonth(state.monthIndex + 1);
  });
  getEl("month-play")?.addEventListener("click", () => {
    if (state.playTimer) {
      stopPlayback();
      renderClimateControls();
      return;
    }
    state.playTimer = setInterval(() => setMonth(state.monthIndex + 1), 1000);
    renderClimateControls();
  });
  getEl("month-scale")?.addEventListener("change", (e: any) => {
    state.monthScale = ["lock", "month", "tropical"].includes(e.target.value) ? e.target.value : "auto";
    updateChoropleth();
  });
  getEl("season-threshold")?.addEventListener("change", (e: any) => {
    const mm = selectedMonthly();
    const v = Number(e.target.value);
    if (mm && mm.season && Number.isFinite(v) && v >= 0) state.seasonThreshold[mm.season] = Math.round(v);
    applyBasinPaint();
    if (state.report) renderReport();
  });
  getEl("season-measure")?.addEventListener("change", (e: any) => {
    state.seasonMeasure = e.target.value === "total" ? "total" : "longest";
    applyBasinPaint();
  });
}

function populateBasinControls(manifest: ReleaseManifest): void {
  const metricSel = getEl("select-metric");
  if (metricSel) {
    const metrics = availableMetrics(manifest);
    // 2026-12-13: outlines first, then climate (annual, then by month), records, then the rest
    const CLIMATE_ANNUAL: Record<string, string> = { env_precip_mm: "Rainfall, annual", env_air_temp_c: "Air temperature, annual average" };
    const groups: Record<string, { id: string; label: string }[]> = { Basins: [], Climate: [] };
    metrics.forEach((m) => {
      const g = CLIMATE_ANNUAL[m.id] ? "Climate" : m.group;
      groups[g] = [...(groups[g] || []), { id: m.id, label: CLIMATE_ANNUAL[m.id] || m.label }];
    });
    groups.Climate.sort((a, b) => (a.id === "env_precip_mm" ? -1 : b.id === "env_precip_mm" ? 1 : 0));
    if (monthlyLevels(manifest).length) groups.Climate.push(...MONTHLY_METRICS.map((m) => ({ id: m.id, label: m.label })));
    const order = ["Basins", "Climate", "GBIF records", ...Object.keys(groups).filter((g) => !["Basins", "Climate", "GBIF records"].includes(g))];
    metricSel.innerHTML = order.filter((g) => groups[g] && groups[g].length)
      .map((g) => `<optgroup label="${escapeHtml(g === "GBIF records" ? "Records" : g)}">${groups[g].map((m) => `<option value="${m.id}">${escapeHtml(m.label)}</option>`).join("")}</optgroup>`)
      .join("");
    const monthlyOpts = monthlyLevels(manifest).length ? "yes" : "";
    const monthlyOk = Boolean(monthlyOpts) && Boolean(monthlyMetricById(state.selectedMetric));
    if (!monthlyOk && !metrics.some((m) => m.id === state.selectedMetric)) state.selectedMetric = metrics[0].id;
    metricSel.value = state.selectedMetric;
    renderColourQuick();
  }
  const levels = basinLevels(manifest);
  const row = getEl("basin-level-row");
  const levelSel = getEl("select-basin-level");
  if (!row || !levelSel) return;
  if (levels.length < 2) {
    row.classList.add("hidden");
    return;
  }
  row.classList.remove("hidden");
  levelSel.innerHTML = `<option value="auto">Automatic (${levels.map((l) => l.level).join(" → ")} as you zoom in)</option>` +
    levels.map((l) => `<option value="${l.key}">${escapeHtml(levelLabel(l.level))}</option>`).join("");
  let saved = "auto";
  try {
    // 2026-12-23: not in an embed: the page's address decides (a visitor's "Fine" left every zoomed-out embed without basins)
    saved = (embedMode ? "" : window.localStorage.getItem("bm.levels")) || "auto";
  } catch (_err) {
    saved = "auto";
  }
  // 2026-12-14: a level in the link (lvl=) wins over this browser's saved choice
  let linked = "";
  try { linked = new URLSearchParams(window.location.search).get("lvl") || ""; } catch (_err) { linked = ""; }
  if (linked === "auto" || levels.some((l) => l.key === linked)) saved = linked;
  state.levelMode = saved === "auto" || levels.some((l) => l.key === saved) ? saved : "auto";
  levelSel.value = state.levelMode;
}

// --- Map export (PNG / PDF) ---------------------------------------------------------------------

let suggestedTitle = "";

function openExportModal(): void {
  const modal = getEl("export-modal");
  if (!modal || !state.usingMapLibre) return;
  const titleInput = getEl("export-map-title");
  // the suggested title follows the view until someone writes their own (2026-12-25)
  if (titleInput && (!titleInput.value || titleInput.value === suggestedTitle)) {
    suggestedTitle = exportTitle({ map: onOpeningView() ? "River basins of the world" : openMapTitle(), taxon: state.selection ? state.selection.label : "",
      everyMap: onOpeningView() && state.showBasins && displayMetric().kind !== "none" ? metricFullName(displayMetric() as any) : "" });
    titleInput.value = suggestedTitle;
  }
  const status = getEl("export-status");
  if (status) status.textContent = "";
  const sizeSel = getEl("export-size");
  if (sizeSel && !sizeSel.options.length) sizeSel.innerHTML = EXPORT_SIZES.map((s) => `<option value="${s.id}">${escapeHtml(s.label)}</option>`).join("");
  const qrNote = getEl("export-qr-note");
  if (qrNote) qrNote.textContent = state.report && !getEl("report-drawer")?.classList.contains("hidden")
    ? "Opens this view on basinmap.org, with the report open." : "Opens this exact view on basinmap.org (position, layers and filters).";
  refreshExportDescription();
  modal.classList.remove("hidden");
  titleInput?.focus();
}

function closeExportModal(): void {
  getEl("export-modal")?.classList.add("hidden");
  getEl("btn-export")?.focus();
}

function captureMapCanvas(map: any): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    // 3D terrain on a slow graphics card can take a long time per frame: give up rather than hang.
    const t = setTimeout(() => reject(new Error("The map is still drawing. Wait for it to settle, or turn off 3D terrain, and try again.")), 30000);
    map.once("render", () => {
      clearTimeout(t);
      const src = map.getCanvas();
      const copy = document.createElement("canvas");
      copy.width = src.width;
      copy.height = src.height;
      const ctx = copy.getContext("2d");
      if (ctx) ctx.drawImage(src, 0, 0);
      resolve(copy);
    });
    map.triggerRepaint();
  });
}

function waitForIdle(map: any, timeoutMs: number): Promise<void> {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, timeoutMs);
    map.once("idle", () => {
      clearTimeout(t);
      resolve();
    });
    map.triggerRepaint();
  });
}

async function exportMap(): Promise<void> {
  const map = state.mapInstance;
  const manifest: any = state.manifest;
  if (!map || !manifest) return;
  const status = getEl("export-status");
  const go = getEl("export-go");
  const format = (document.querySelector('input[name="export-format"]:checked') as any)?.value || "png";
  const factor = Number(getEl("export-scale")?.value || 1);
  const withLegend = Boolean(getEl("export-legend")?.checked);
  const title = (getEl("export-map-title")?.value || "basinmap.org map").trim();
  const size = exportSizeById(getEl("export-size")?.value || "screen");
  const qrText = getEl("export-qr")?.checked ? exportLink() : "";
  const saveDescription = Boolean(getEl("export-save-description")?.checked);
  if (go) go.disabled = true;
  if (status) status.textContent = "Rendering the map…";
  const originalRatio = typeof map.getPixelRatio === "function" ? map.getPixelRatio() : window.devicePixelRatio || 1;
  try {
    if (factor > 1 && typeof map.setPixelRatio === "function") {
      map.setPixelRatio(Math.min(4, (window.devicePixelRatio || 1) * factor));
      await waitForIdle(map, 15000);
    }
    const mapCanvas = await captureMapCanvas(map);
    const ratio = mapCanvas.width / map.getCanvas().clientWidth;
    let out = composeExport(mapCanvas, ratio, title, withLegend, manifest, qrText);
    if (size.width) {
      // Social sizes: crop the map so the finished picture has the target shape, then scale to its pixel size.
      const extra = out.height - mapCanvas.height;
      const c = cropForAspect(mapCanvas.width, mapCanvas.height, extra, size.width, size.height);
      const cropped = document.createElement("canvas");
      cropped.width = c.w;
      cropped.height = c.h;
      cropped.getContext("2d")?.drawImage(mapCanvas, c.sx, c.sy, c.w, c.h, 0, 0, c.w, c.h);
      const composed = composeExport(cropped, ratio, title, withLegend, manifest, qrText);
      const fin = document.createElement("canvas");
      fin.width = size.width;
      fin.height = size.height;
      const fctx = fin.getContext("2d");
      if (!fctx) throw new Error("canvas unavailable");
      fctx.fillStyle = "#ffffff";
      fctx.fillRect(0, 0, fin.width, fin.height);
      const k = Math.min(fin.width / composed.width, fin.height / composed.height);
      const dw = Math.round(composed.width * k);
      const dh = Math.round(composed.height * k);
      fctx.imageSmoothingQuality = "high";
      fctx.drawImage(composed, Math.round((fin.width - dw) / 2), Math.round((fin.height - dh) / 2), dw, dh);
      out = fin;
    }
    const date = new Date();
    const info = exportInfo(title);
    if (saveDescription && info) {
      const name = exportFileName(title, format === "pdf" ? "pdf" : "png", date);
      downloadBlob(new Blob([describeExport(info) + "\n"], { type: "text/plain;charset=utf-8" }), descriptionFileName(name));
    }
    if (format === "pdf") {
      const blob: Blob = await new Promise((res, rej) => out.toBlob((b: Blob | null) => (b ? res(b) : rej(new Error("JPEG encoding failed"))), "image/jpeg", 0.92));
      const jpeg = new Uint8Array(await blob.arrayBuffer());
      const pdf = pdfFromJpeg(jpeg, out.width, out.height, title);
      downloadBlob(new Blob([pdf as BlobPart], { type: "application/pdf" }), exportFileName(title, "pdf", date));
    } else {
      const blob: Blob = await new Promise((res, rej) => out.toBlob((b: Blob | null) => (b ? res(b) : rej(new Error("PNG encoding failed"))), "image/png"));
      downloadBlob(blob, exportFileName(title, "png", date));
    }
    if (status) status.textContent = "Done. Check your downloads.";
  } catch (err: any) {
    if (status) status.textContent = `Export failed: ${err?.message || err}. A background map provider may block image export; try “No background map”.`;
  } finally {
    if (factor > 1 && typeof map.setPixelRatio === "function") map.setPixelRatio(originalRatio);
    if (go) go.disabled = false;
  }
}

/** Credit lines for exports and image descriptions (every source drawn on the map). */
/** 2026-12-21: which reference layers are drawn on the map now (a layer whose toggle is on but whose tiles are not
 *  published is not drawn, so it is not named). */
function shownReferenceLayers(): ReferenceLayersShown {
  const map = state.mapInstance;
  const drawn = (layer: string) => {
    try { return Boolean(map && map.getLayer(layer) && map.getLayoutProperty(layer, "visibility") !== "none"); } catch (_err) { return false; }
  };
  const on = (input: string) => Boolean((getEl(input) as any)?.checked);
  const rivers = drawn("rivers-line");
  return { rivers, riverTemperature: rivers && on("toggle-river-temp"), lakes: styleLayers(map).some((l: any) => l.source === "lakes" && drawn(l.id)),
    springs: styleLayers(map).some((l: any) => l.source === "springs" && drawn(l.id)), huc8: styleLayers(map).some((l: any) => l.source === "huc8" && drawn(l.id)) };
}

/** What is on the map, for titles: all fishes together or the open map. */
const openMapTitle = (): string => (onOpeningView() ? "All fishes together" : state.dataset ? state.dataset.title : "basinmap.org");

/** Colours that count the records of every map are drawn (2026-12-25: they were credited to the open map's download alone). */
const coloursOverEveryMap = (): boolean => state.showBasins && overEveryMap(displayMetric().id);

function exportCredits(manifest: any): string[] {
  const doi = manifest.provenance?.gbif_doi || "";
  const out = onOpeningView() && !coloursOverEveryMap() ? [] // rainfall and the like, without a single record
    : !coloursOverEveryMap() ? [`Data: GBIF.org occurrence download doi:${doi}`]
    : [EVERY_MAP_CREDIT, ...(state.showOccurrences ? [`Dots: GBIF.org occurrence download doi:${doi}`] : [])];
  out.push("HydroBASINS (Lehner & Grill 2013)");
  if (manifest.environment) out.push("BasinATLAS (Linke et al. 2019, CC BY 4.0)");
  const mm = selectedMonthly();
  if (mm) out.push("climate WorldClim v1.4, 1950–2000 averages");
  const bm = state.basemap !== "none" ? BASEMAPS.find((b) => b.id === state.basemap) : null;
  if (bm) out.push(`Background: ${plainAttribution((bm as any).attribution)}`);
  if (state.basemap === "gibs") out.push(`${GIBS_CREDIT}, ${state.gibsDate}`);
  if (state.hillshade || state.elevationColours || state.terrain3d) out.push(TERRAIN_CREDIT);
  if (localitiesLegend().length) out.push("Numbered points: the user's own list, not GBIF records");
  for (const id of state.overlaySel) {
    const ov = state.overlays.get(id);
    if (ov) out.push(overlayCredit(ov.title, ov.doi));
  }
  // 2026-12-21: the reference layers drawn in the picture, credited as the live map credits them
  const shown = shownReferenceLayers();
  if (shown.rivers) out.push(plainAttribution(RIVERS_ATTRIBUTION));
  if (shown.riverTemperature) out.push(RIVER_TEMP_CREDIT);
  if (shown.lakes) out.push(plainAttribution(LAKES_ATTRIBUTION));
  if (shown.springs) out.push(plainAttribution(SPRINGS_ATTRIBUTION));
  if (state.trace.dams && state.trace.dams.dams.length) out.push(DAMS_CREDIT);
  if (shown.huc8) out.push("Watersheds: USGS WBD (HUC-8)");
  out.push(`Made with basinmap.org on ${new Date().toISOString().slice(0, 10)}`);
  return out;
}

interface ExportKeyItem { colour: string; label: string; italic?: boolean; count?: number; ring?: boolean }
interface ExportKeyOptions {
  groupCounts?: Map<string, number> | null; // records per family/genus to show (a basin report: the basin's own)
  countsLabel?: string; // "in this basin"
}

/** 2026-12-13: the key for record dots in a map picture: families or genera in the map's colours (counted in view,
 * or as given), then approved observations and other maps' rings when shown. null when dots carry no colours to
 * explain (one colour, no extras) or a species key (letters) is already drawn. */
function exportDotKey(opts: ExportKeyOptions): { title: string; items: ExportKeyItem[]; note: string } | null {
  const items: ExportKeyItem[] = [];
  let title = "";
  let note = "";
  if (state.showOccurrences && state.keyEntries.some((k) => k.genus)) {
    // a large family coloured by genus (no letters on the dots)
    const gens = keyGenera(state.keyEntries.filter((k) => !state.hiddenSpecies.has(k.key)));
    for (const g of gens.filter((x) => x.color !== OTHER_SPECIES_COLOR).slice(0, 11)) items.push({ colour: g.color, label: g.genus, italic: true, count: g.count });
    const rest = gens.filter((x) => x.color === OTHER_SPECIES_COLOR);
    if (rest.length) items.push({ colour: OTHER_SPECIES_COLOR, label: `${rest.length} other genera`, count: rest.reduce((t, g) => t + g.count, 0) });
    title = `Dots: ${state.selection ? state.selection.label : ""} by genus (records on the map)`;
  } else if (state.showOccurrences && dotsGrouping() && !state.keyEntries.length) {
    const colouring = dots.mode === "family" ? colourGroups(dots.groups, "family", null) : dots.view;
    const colourOf = new Map<string, string>();
    for (const g of colouring) colourOf.set(g.label, g.colour);
    const given = opts.groupCounts && opts.groupCounts.size ? opts.groupCounts : null;
    const inView = !given && dots.counts && dots.counts.size ? dots.counts : null;
    const counts: Map<string, number> | null = given || inView;
    const groups = counts
      ? [...counts.entries()].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([label, n]) => ({ label, n }))
      : colouring.filter((g: any) => g.total > 0).map((g: any) => ({ label: g.label, n: Number(g.total) || 0 }));
    const named = groups.filter((g) => colourOf.has(g.label) && colourOf.get(g.label) !== OTHER_GROUP_COLOUR);
    const shown = named.slice(0, 11);
    const rest = groups.filter((g) => !shown.includes(g));
    for (const g of shown) items.push({ colour: colourOf.get(g.label) || OTHER_GROUP_COLOUR, label: g.label, italic: dots.mode !== "family", count: counts ? g.n : undefined });
    if (rest.length) items.push({ colour: OTHER_GROUP_COLOUR, label: `${rest.length} other ${dotNoun(dots.mode, rest.length !== 1)}`,
      count: counts ? rest.reduce((t, g) => t + g.n, 0) : undefined });
    const noun = dotNoun(dots.mode, false);
    title = `Dots: GBIF records by ${noun}${given ? ` (records ${opts.countsLabel || "here"})` : inView ? " (records in view)" : ""}`;
    note = "Each dot is a record location; zoomed out, nearby records share a dot, so the counts are in the key and tables, not the dots.";
  } else if (state.showOccurrences && !state.keyEntries.length && (state.overlaySel.length || state.showApproved)) {
    items.push({ colour: OCCURRENCE_COLOR, label: "GBIF records" });
  }
  if (state.showApproved && Array.isArray(state.approvedOccurrences) && state.approvedOccurrences.length) {
    items.push({ colour: "#d97706", label: "Approved observations (not yet on GBIF)" });
  }
  for (const id of state.overlaySel) {
    const ov = state.overlays.get(id);
    if (ov) items.push({ colour: ov.colour, label: overlayLabel(ov, ov.title), ring: true });
  }
  if (!items.length) return null;
  return { title: title || "Dots", items, note };
}

/** Wrap " · "-joined credit parts into lines that fit ``maxWidth`` (no squeezing at small sizes). */
function wrapCredits(ctx: CanvasRenderingContext2D, parts: string[], maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const p of parts) {
    const next = line ? `${line} · ${p}` : p;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = p;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function composeExport(mapCanvas: HTMLCanvasElement, ratio: number, title: string, withLegend: boolean, manifest: any, qrText?: string,
                       opts: ExportKeyOptions = {}): HTMLCanvasElement {
  const r = Math.max(1, ratio);
  const pad = Math.round(14 * r);
  const headerH = Math.round(46 * r);
  const keyed = withLegend ? state.keyEntries.filter((k) => k.letter && !state.hiddenSpecies.has(k.key)) : [];
  const keyCols = 3;
  const keyRows = Math.ceil(keyed.length / keyCols);
  // Stage 17: the user's own numbered points get their own key under the GBIF species.
  const userKey = withLegend ? localitiesLegend().slice(0, 24) : [];
  const userRows = userKey.length ? 1 + Math.ceil(userKey.length / keyCols) : 0;
  // 2026-12-13: what the dot colours mean (family or genus, approved observations, other maps' rings)
  const dotKey = withLegend ? exportDotKey(opts) : null;
  const dotRows = dotKey && dotKey.items.length ? 1 + Math.ceil(dotKey.items.length / keyCols) + (dotKey.note ? 1 : 0) : 0;
  const legendH = withLegend ? Math.round((54 + keyRows * 15 + userRows * 15 + dotRows * 15) * r) : 0;
  const measure = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
  measure.font = `400 ${Math.round(9 * r)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const creditLines = wrapCredits(measure, exportCredits(manifest), mapCanvas.width - 2 * pad);
  const footerH = Math.round((14 + 13 * creditLines.length) * r);
  const out = document.createElement("canvas");
  out.width = mapCanvas.width;
  out.height = headerH + mapCanvas.height + legendH + footerH;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, out.width, out.height);
  const font = (px: number, weight: string) => `${weight} ${Math.round(px * r)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.fillStyle = "#0b2538";
  ctx.font = font(17, "600");
  ctx.textBaseline = "top";
  ctx.fillText(title, pad, Math.round(9 * r), out.width - 2 * pad);
  ctx.font = font(11, "400");
  ctx.fillStyle = "#4b6173";
  const metric = displayMetric();
  const rf = describeFilters(state.recordFilters);
  const refs = referenceLayerNames(shownReferenceLayers()); // 2026-12-21: e.g. "HydroRIVERS rivers"
  const of = onOpeningView() || (coloursOverEveryMap() && !state.showOccurrences) ? "" : `${state.dataset ? state.dataset.title + " · " : ""}release ${manifest.current_version} · `;
  const sub = `${of}basins: ${traceKey()?.label || metric.label}${refs.length ? ` · ${refs.join(" · ")}` : ""}${state.selection ? ` · species: ${state.selection.label}` : ""}${areasShown ? ` · shaded areas: ${areaRecords().toLocaleString("en-US")} records without coordinates` : ""}${rf ? ` · ${rf}` : ""}`;
  ctx.fillText(sub, pad, Math.round(29 * r), out.width - 2 * pad);
  ctx.drawImage(mapCanvas, 0, headerH);
  if (qrText) {
    try {
      const q = qrWithQuietZone(qrText);
      const cell = Math.max(2, Math.floor((Math.min(110 * r, mapCanvas.width * 0.18)) / q.length));
      const qs = cell * q.length;
      const qx = mapCanvas.width - qs - pad;
      const qy = headerH + mapCanvas.height - qs - pad - Math.round(12 * r);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(qx, qy, qs, qs + Math.round(12 * r));
      ctx.fillStyle = "#000000";
      for (let yy = 0; yy < q.length; yy++) for (let xx = 0; xx < q.length; xx++) if (q[yy][xx]) ctx.fillRect(qx + xx * cell, qy + yy * cell, cell, cell);
      ctx.fillStyle = "#13222e";
      ctx.font = `600 ${Math.round(8.5 * r)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("Open this map", qx + qs / 2, qy + qs - Math.round(2 * r));
      ctx.textAlign = "left";
    } catch (_err) {
      // A link too long for the QR code: export without it.
    }
  }
  ctx.strokeStyle = "#d3dfe8";
  ctx.lineWidth = Math.max(1, r);
  ctx.strokeRect(0, headerH, mapCanvas.width, mapCanvas.height);

  let y = headerH + mapCanvas.height + Math.round(10 * r);
  if (withLegend) {
    // Choropleth ramp
    const domain = state.metricDomains[`${activeLevelKey()}:${metric.id}`];
    const x0 = pad;
    ctx.fillStyle = "#13222e";
    ctx.font = font(11, "600");
    const tkey = traceKey(); // 2026-12-15: a climate match or downstream screen on the map is what its key shows
    // 2026-12-21: with the basin layer off the picture has no basin colours, so its key says so instead of naming one
    // 2026-12-21: monthly colourings already name their unit ("Rainfall, October (mm)"): not twice
    const unitNote = metric.kind !== "count" && metric.unit && metric.unit !== "index" && !String(metric.label).includes(`(${metric.unit})`) ? ` (${metric.unit})` : "";
    ctx.fillText(tkey ? tkey.label : !state.showBasins ? "River basins: not shown" : `${metricFullName(metric as any)}${unitNote}`, x0, y);
    if (tkey || (domain && state.showBasins && metric.kind === "bands")) {
      const stops: { color: string; label: string }[] = tkey ? tkey.stops : legendStops(metric, domain);
      ctx.font = font(9.5, "400");
      let bx = x0;
      const sw = Math.round(9 * r);
      for (const st of stops) {
        const tw = ctx.measureText(st.label).width;
        if (bx + sw + 4 * r + tw > out.width - pad - Math.round(140 * r)) break;
        ctx.fillStyle = st.color;
        ctx.fillRect(bx, y + Math.round(17 * r), sw, sw);
        ctx.strokeStyle = "#9aa9b5";
        ctx.lineWidth = Math.max(0.5, 0.5 * r);
        ctx.strokeRect(bx, y + Math.round(17 * r), sw, sw);
        ctx.fillStyle = "#4b6173";
        ctx.fillText(st.label, bx + sw + 4 * r, y + Math.round(17 * r));
        bx += sw + 4 * r + tw + 10 * r;
      }
      if (!tkey && metric.source) {
        ctx.font = font(8.5, "400");
        ctx.fillText(metric.source, x0, y + Math.round(31 * r), out.width - 2 * pad - Math.round(140 * r));
      }
    } else if (domain && state.showBasins) {
      const stops = legendStops(metric, domain);
      const w = Math.round(180 * r);
      const h = Math.round(9 * r);
      const grad = ctx.createLinearGradient(x0, 0, x0 + w, 0);
      stops.forEach((st: any, i: number) => grad.addColorStop(i / (stops.length - 1), st.color));
      ctx.fillStyle = grad;
      ctx.fillRect(x0, y + Math.round(16 * r), w, h);
      ctx.fillStyle = "#4b6173";
      ctx.font = font(9.5, "400");
      stops.forEach((st: any, i: number) => {
        const tx = x0 + (w * i) / (stops.length - 1);
        ctx.textAlign = i === 0 ? "left" : i === stops.length - 1 ? "right" : "center";
        ctx.fillText(st.label, tx, y + Math.round(28 * r));
      });
      ctx.textAlign = "left";
    }
    // Scale bar
    const center = state.mapInstance.getCenter();
    const mpp = metresPerPixel(center.lat, state.mapInstance.getZoom()) / r;
    const bar = scaleBar(mpp, Math.round(120 * r));
    const bx = out.width - pad - bar.px;
    const by = y + Math.round(18 * r);
    ctx.strokeStyle = "#13222e";
    ctx.lineWidth = Math.max(1.5, 1.5 * r);
    ctx.beginPath();
    ctx.moveTo(bx, by - 5 * r);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + bar.px, by);
    ctx.lineTo(bx + bar.px, by - 5 * r);
    ctx.stroke();
    ctx.fillStyle = "#13222e";
    ctx.font = font(10, "400");
    ctx.textAlign = "right";
    ctx.fillText(`${bar.label} (at map center)`, out.width - pad, by + Math.round(4 * r));
    ctx.textAlign = "left";
    // Species key
    let ky = y + Math.round(46 * r);
    const colW = (out.width - 2 * pad) / keyCols;
    keyed.forEach((k, i) => {
      const cx = pad + (i % keyCols) * colW;
      const cy = ky + Math.floor(i / keyCols) * Math.round(15 * r);
      ctx.fillStyle = k.color;
      ctx.beginPath();
      ctx.arc(cx + 6 * r, cy + 6 * r, 6 * r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = font(8.5, "700");
      ctx.textAlign = "center";
      ctx.fillText(k.letter, cx + 6 * r, cy + 1.5 * r);
      ctx.textAlign = "left";
      ctx.fillStyle = "#13222e";
      ctx.font = font(10, "italic 400");
      ctx.fillText(k.name, cx + 16 * r, cy + 1 * r, colW - 20 * r);
    });
    if (dotKey && dotKey.items.length) {
      let dy = ky + keyRows * Math.round(15 * r);
      ctx.fillStyle = "#13222e";
      ctx.font = font(10, "600");
      ctx.fillText(dotKey.title, pad, dy, out.width - 2 * pad);
      dy += Math.round(15 * r);
      dotKey.items.forEach((k: ExportKeyItem, i: number) => {
        const cx = pad + (i % keyCols) * colW;
        const cy = dy + Math.floor(i / keyCols) * Math.round(15 * r);
        ctx.beginPath();
        ctx.arc(cx + 6 * r, cy + 6 * r, 5 * r, 0, Math.PI * 2);
        if (k.ring) {
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.strokeStyle = k.colour;
          ctx.lineWidth = Math.max(1.5, 2 * r);
          ctx.stroke();
        } else {
          ctx.fillStyle = k.colour;
          ctx.fill();
          ctx.strokeStyle = "#1f2937";
          ctx.lineWidth = Math.max(0.5, 0.8 * r);
          ctx.stroke();
        }
        ctx.fillStyle = "#13222e";
        ctx.font = font(10, k.italic ? "italic 400" : "400");
        ctx.fillText(`${k.label}${k.count !== undefined ? ` (${k.count.toLocaleString("en-US")})` : ""}`, cx + 16 * r, cy + 1 * r, colW - 20 * r);
      });
      if (dotKey.note) {
        ctx.fillStyle = "#4b6173";
        ctx.font = font(9, "400");
        ctx.fillText(dotKey.note, pad, dy + Math.ceil(dotKey.items.length / keyCols) * Math.round(15 * r), out.width - 2 * pad);
      }
      ky = dy + (Math.ceil(dotKey.items.length / keyCols) + (dotKey.note ? 1 : 0)) * Math.round(15 * r) - keyRows * Math.round(15 * r);
    }
    if (userKey.length) {
      let uy = ky + keyRows * Math.round(15 * r);
      ctx.fillStyle = "#13222e";
      ctx.font = font(10, "600");
      ctx.fillText("Your points (numbered, dark ring; not GBIF records)", pad, uy);
      uy += Math.round(15 * r);
      userKey.forEach((k: any, i: number) => {
        const cx = pad + (i % keyCols) * colW;
        const cy = uy + Math.floor(i / keyCols) * Math.round(15 * r);
        ctx.fillStyle = k.color;
        ctx.beginPath();
        ctx.arc(cx + 6 * r, cy + 6 * r, 6 * r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#111827";
        ctx.lineWidth = Math.max(1, 1.5 * r);
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = font(8, "700");
        ctx.textAlign = "center";
        ctx.fillText(String(k.num), cx + 6 * r, cy + 1.5 * r);
        ctx.textAlign = "left";
        ctx.fillStyle = "#13222e";
        ctx.font = font(10, k.name === "no species name" ? "400" : "italic 400");
        ctx.fillText(`${k.name} (${k.count})`, cx + 16 * r, cy + 1 * r, colW - 20 * r);
      });
    }
    y += legendH;
  }
  // Attribution footer, wrapped so it stays readable at every size
  ctx.fillStyle = "#4b6173";
  ctx.font = font(9, "400");
  y = headerH + mapCanvas.height + legendH + Math.round(4 * r);
  creditLines.forEach((line, i) => ctx.fillText(line, pad, y + Math.round(13 * i * r), out.width - 2 * pad));
  return out;
}

/** The link a QR code in an export opens: the open report, or the dataset. */
function exportLink(): string {
  return viewLink(Boolean(state.report) && !getEl("report-drawer")?.classList.contains("hidden"));
}

function exportInfo(title: string): ExportInfo | null {
  const manifest: any = state.manifest;
  const map = state.mapInstance;
  if (!manifest) return null;
  const metric = displayMetric();
  const every = coloursOverEveryMap();
  const domain = state.metricDomains[`${activeLevelKey()}:${metric.id}`];
  let metricText = "";
  if (state.showBasins) {
    if (metric.kind === "none") metricText = "river basin outlines";
    else if (metric.kind === "bands" && metric.bands) metricText = `${metricFullName(metric as any)}, in bands from ${metric.bands.labels[0]} to ${metric.bands.labels[metric.bands.labels.length - 1]}`;
    else if (domain) metricText = `${metricFullName(metric as any)}${metric.unit && metric.unit !== "index" && metric.kind !== "count" ? ` (${metric.unit})` : ""}, from ${formatNumber(domain[0])} to ${formatNumber(domain[1])} in view${metric.kind === "count" ? " on a log scale" : ""}`;
    else metricText = metricFullName(metric as any);
  }
  const layers: string[] = [];
  const lvl = state.levels.find((l) => l.key === activeLevelKey());
  if (state.showBasins) layers.push(`HydroBASINS ${lvl ? levelLabel(lvl.level).toLowerCase() : "basins"}`);
  if (state.showOccurrences) layers.push("GBIF occurrence records as dots");
  if (state.showApproved) layers.push("approved local observations as orange dots");
  if (state.hillshade) layers.push("hillshade");
  if (state.elevationColours) layers.push("elevation colors");
  if (state.terrain3d) layers.push(`3D terrain (${state.exaggeration}× height)`);
  layers.push(...referenceLayerNames(shownReferenceLayers())); // 2026-12-21
  if (state.pinned) layers.push(`a pinned reference basin, ${state.pinned.name}, outlined in purple`);
  const rf = describeFilters(state.recordFilters);
  if (rf) layers.push(`${rf.replace("GBIF records:", "GBIF records filtered to")}`);
  let bounds: number[] | null = null;
  try {
    const b = map ? map.getBounds() : null;
    if (b) bounds = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
  } catch (_err) {
    bounds = null;
  }
  const bm = state.basemap !== "none" ? BASEMAPS.find((x) => x.id === state.basemap) : null;
  const background = state.basemap === "gibs" ? `NASA Terra MODIS satellite imagery, ${state.gibsDate}` : bm ? bm.label : "none";
  const credits = exportCredits(manifest).filter((c) => !c.startsWith("Data: GBIF") && !c.startsWith("Dots: GBIF") && !c.startsWith("HydroBASINS") && !c.startsWith("Made with") && !c.startsWith("Background:"));
  return {
    title, dataset: state.dataset && !(every && !state.showOccurrences) && !onOpeningView() ? state.dataset.title : "", release: manifest.current_version,
    doi: (every && !state.showOccurrences) || onOpeningView() ? "" : manifest.provenance?.gbif_doi || "", everyMap: every,
    background, layers, metric: metricText, bounds, credits, link: exportLink(),
    selection: [state.selection ? state.selection.label : "", placeFilterText(), livebearersHidden() ? "livebearers hidden" : "",
      fadeKind() === "threatened" ? "species that are not threatened faded" : fadeKind() ? "records not stated as introduced faded" : ""].filter(Boolean).join("; "),
  };
}

function refreshExportDescription(): void {
  const box = getEl("export-description");
  if (!box) return;
  const title = (getEl("export-map-title")?.value || "basinmap.org map").trim();
  const info = exportInfo(title);
  box.value = info ? describeExport(info) : "";
}

// --- Stage 12c: relief, 3D terrain, satellite by date, layer opacity --------------------------------

function reliefSources(): Record<string, any> {
  return {
    "terrain-dem": { type: "raster-dem", tiles: [TERRAIN_TILES], encoding: "terrarium", tileSize: 256, maxzoom: TERRAIN_MAXZOOM, attribution: TERRAIN_ATTRIBUTION },
    "terrain-dem-3d": { type: "raster-dem", tiles: [TERRAIN_TILES], encoding: "terrarium", tileSize: 256, maxzoom: TERRAIN_MAXZOOM },
    "elevation-colours": { type: "raster", tiles: ["bm-elev://{z}/{x}/{y}"], tileSize: 256, maxzoom: 12 },
    "basemap-gibs": { type: "raster", tiles: gibsTiles(state.gibsDate), tileSize: 256, maxzoom: GIBS_MAXZOOM, attribution: GIBS_ATTRIBUTION },
  };
}

function reliefLayers(): any[] {
  return [
    { id: "basemap-gibs", type: "raster", source: "basemap-gibs", layout: { visibility: state.basemap === "gibs" ? "visible" : "none" } },
    { id: "relief-elevation", type: "raster", source: "elevation-colours", layout: { visibility: "none" }, paint: { "raster-opacity": state.opacity.elevation } },
    { id: "relief-hillshade", type: "hillshade", source: "terrain-dem", layout: { visibility: "none" }, paint: hillshadePaint(state.opacity.hillshade) },
  ];
}

async function decodeTile(url: string, signal?: AbortSignal): Promise<ImageData> {
  const res = await fetch(url, { signal, mode: "cors" });
  if (!res.ok) throw new Error(`Tile ${res.status}`);
  const bmp = await createImageBitmap(await res.blob());
  const canvas: any = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(256, 256) : Object.assign(document.createElement("canvas"), { width: 256, height: 256 });
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, 256, 256);
  return ctx.getImageData(0, 0, 256, 256);
}

/** bm-elev://z/x/y: an AWS Terrarium tile recoloured with the elevation ramp, in the browser. */
function registerElevationProtocol(maplibre: any): void {
  maplibre.addProtocol("bm-elev", async (params: any, abort: AbortController) => {
    const parts = String(params.url).replace("bm-elev://", "").split("/").map(Number);
    const img = await decodeTile(terrainTileUrl(parts[0], parts[1], parts[2]), abort && abort.signal);
    colouriseTerrarium(img.data);
    const canvas: any = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(256, 256) : Object.assign(document.createElement("canvas"), { width: 256, height: 256 });
    canvas.getContext("2d").putImageData(img, 0, 0);
    const blob: Blob = canvas.convertToBlob ? await canvas.convertToBlob({ type: "image/png" })
      : await new Promise((res) => canvas.toBlob((b: Blob) => res(b), "image/png"));
    return { data: await blob.arrayBuffer() };
  });
}

const elevationTiles: Map<string, Promise<ImageData>> = new Map();
const ELEVATION_TILE_BUDGET = 40;

function pointCoords(feature: any, e: any): number[] | null {
  const g = feature && feature.geometry;
  if (g && g.type === "Point" && Array.isArray(g.coordinates)) return [Number(g.coordinates[0]), Number(g.coordinates[1])];
  return e && e.lngLat ? [e.lngLat.lng, e.lngLat.lat] : null;
}

/** Approximate ground elevation for the selected record, from the same open terrain tiles. */
async function showPointElevation(): Promise<void> {
  const ll = state.lastPointLngLat;
  const el = getEl("occ-elevation");
  if (!el || !ll) return;
  const t = tilePixel(ll[0], ll[1], 12);
  const url = terrainTileUrl(12, t.x, t.y);
  if (!elevationTiles.has(url)) {
    if (elevationTiles.size >= ELEVATION_TILE_BUDGET) {
      el.textContent = "";
      return;
    }
    elevationTiles.set(url, decodeTile(url));
  }
  try {
    const img = await (elevationTiles.get(url) as Promise<ImageData>);
    if (getEl("occ-elevation") !== el) return;
    const i = (t.py * 256 + t.px) * 4;
    const m = Math.round(decodeTerrarium(img.data[i], img.data[i + 1], img.data[i + 2]));
    el.innerHTML = `<strong>Ground elevation:</strong> ≈ ${escapeHtml(m.toLocaleString())} m <span class="muted-note">(terrain model, not the recorded altitude)</span>`;
  } catch (_err) {
    elevationTiles.delete(url);
    el.textContent = "";
  }
}

// 2026-12-13: the 3D terrain is set only when it changes, and never during a camera move. Setting it again on
// every relief click (hillshade, elevation colours) rebuilt the terrain each time, and setting it while the map
// tilts can stall the map: zoom and drag stopped answering.
let terrainApplied = "off";
let terrainFrame = 0;

function applyTerrain(): void {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return;
  const want = state.terrain3d ? `on:${state.exaggeration}` : "off";
  if (want === terrainApplied) return;
  if (map.isMoving()) {
    map.once("moveend", () => applyTerrain());
    return;
  }
  try {
    map.setTerrain(state.terrain3d ? { source: "terrain-dem-3d", exaggeration: state.exaggeration } : null);
    terrainApplied = want;
  } catch (_err) {
    // Older engines without terrain support: leave the map flat.
  }
}

function applyRelief(): void {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map || !map.getLayer("relief-hillshade")) return;
  map.setLayoutProperty("relief-hillshade", "visibility", state.hillshade ? "visible" : "none");
  map.setLayoutProperty("relief-elevation", "visibility", state.elevationColours ? "visible" : "none");
  applyTerrain();
  renderReliefControls();
  scheduleUrlSync();
}

function applyOpacity(): void {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return;
  const o = state.opacity;
  const set = (id: string, prop: string, v: any) => {
    if (map.getLayer(id)) map.setPaintProperty(id, prop, v);
  };
  for (const key of Object.keys(state.levelLayers)) {
    for (const id of state.levelLayers[key].fill) set(id, "fill-opacity", o.basins);
    for (const id of state.levelLayers[key].outline) set(id, "line-opacity", outlineOpacity(key));
  }
  applyParentOutlines(); // 2026-12-15
  for (const b of BASEMAPS) set(`basemap-${b.id}`, "raster-opacity", (b.id === "satellite" ? 0.95 : 1) * o.background);
  set("basemap-gibs", "raster-opacity", o.background);
  set("relief-elevation", "raster-opacity", o.elevation);
  if (map.getLayer("relief-hillshade")) {
    const hp = hillshadePaint(o.hillshade);
    for (const k of Object.keys(hp)) map.setPaintProperty("relief-hillshade", k, hp[k]);
  }
  const ids = state.mapLayerIds;
  // 2026-12-12: "other places faded": records outside the chosen places at a fifth of their opacity.
  const fadeExpr = state.placeFilter && state.placeFilter.mode === "fade" ? placeExpression(state.placeFilter.codes) : null;
  const f = (v: number): any => (fadeExpr ? ["case", fadeExpr, v, v * 0.2] : v);
  // 2026-12-22: "Fade species that are not threatened": the threatened ones (or records stated as introduced) stay, on top
  const focus = fadeExpression();
  const g = (v: number): any => (focus ? ["case", fadeExpr ? ["all", fadeExpr, focus] : focus, v, v * 0.15] : f(v));
  const onTop = (id: string, on: boolean) => { if (map.getLayer(id)) map.setLayoutProperty(id, "circle-sort-key", on && focus ? ["case", focus, 1, 0] : undefined); };
  for (const id of ids.occurrences) {
    set(id, "circle-opacity", g(o.records));
    set(id, "circle-stroke-opacity", g(o.records));
    onTop(id, true);
  }
  for (const id of ids.bins) {
    set(id, "circle-opacity", f(0.4 * o.records));
    set(id, "circle-stroke-opacity", f(0.7 * o.records));
  }
  const keyedNow = state.keyEntries.length > 0;
  for (const id of ids.groupBins || []) {
    set(id, "circle-opacity", f(0.9 * o.records));
    set(id, "circle-stroke-opacity", f(0.8 * o.records));
  }
  for (const id of ids.speciesBins) {
    const h = fadeKind() === "threatened" ? g : f; // overview dots do not say what is introduced
    set(id, "circle-opacity", h((keyedNow || focus ? 0.85 : 0.6) * o.records));
    set(id, "circle-stroke-opacity", h((keyedNow ? 1 : 0.9) * o.records));
    onTop(id, fadeKind() === "threatened");
  }
  for (const id of ids.letters) set(id, "text-opacity", g(o.records));
  for (const ov of state.overlays.values()) {
    const fo = (v: number): any => (fadeExpr && ov.placeReady ? ["case", fadeExpr, v, v * 0.2] : v);
    for (const id of ov.layers) {
      const bins = id.endsWith("-bins");
      set(id, "circle-opacity", fo((bins ? 0.55 : 0.85) * o.records));
      set(id, "circle-stroke-opacity", fo((bins ? 0.9 : 1) * o.records));
    }
  }
  set("approved-circle", "circle-opacity", o.approved);
  set("approved-circle", "circle-stroke-opacity", o.approved);
  scheduleUrlSync();
}

function saveOpacity(): void {
  try {
    if (!embedMode) window.localStorage.setItem("bm.opacity", JSON.stringify(state.opacity)); // 2026-12-23: as bm.levels
  } catch (_err) {
    // Storage unavailable: the setting still applies for this visit.
  }
}

function renderOpacityControls(): void {
  const box = getEl("opacity-controls");
  if (!box) return;
  box.innerHTML = OPACITY_LAYERS.map((l) => {
    const pct = Math.round((state.opacity[l.key] ?? l.def) * 100);
    return `<div class="opacity-row">
      <label for="opacity-${l.key}">${escapeHtml(l.label)} <span class="opacity-value" id="opacity-${l.key}-value">${pct}%</span></label>
      <div class="opacity-inputs">
        <input type="range" id="opacity-${l.key}" data-key="${l.key}" min="0" max="100" step="5" value="${pct}" />
        <button type="button" class="btn btn-small opacity-reset" data-key="${l.key}" aria-label="Reset ${escapeHtml(l.label)} opacity">↺</button>
      </div></div>`;
  }).join("");
  box.querySelectorAll("input[type=range]").forEach((inp: any) => {
    inp.addEventListener("input", () => {
      const key = inp.dataset.key;
      state.opacity[key] = Number(inp.value) / 100;
      const v = getEl(`opacity-${key}-value`);
      if (v) v.textContent = `${inp.value}%`;
      applyOpacity();
      saveOpacity();
      syncQuickShades();
    });
  });
  box.querySelectorAll(".opacity-reset").forEach((btn: any) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.key;
      const def = OPACITY_LAYERS.find((l) => l.key === key);
      state.opacity[key] = def ? def.def : 1;
      renderOpacityControls();
      applyOpacity();
      saveOpacity();
      syncQuickShades();
    });
  });
}

// 2026-12-13: shading strength where the layers are chosen (the same values as under Layer transparency)
const QUICK_SHADES: { box: string; key: string; label: string; on: () => boolean }[] = [
  { box: "shade-basins", key: "basins", label: "Shading", on: () => metricById(state.selectedMetric).kind !== "none" || Boolean(selectedMonthly()) || state.spread.on },
  { box: "shade-relief", key: "hillshade", label: "Hillshade", on: () => state.hillshade },
  { box: "shade-relief", key: "elevation", label: "Elevation", on: () => state.elevationColours },
];

function syncQuickShades(): void {
  const boxes = new Map<string, string>();
  for (const q of QUICK_SHADES) {
    if (!q.on()) continue;
    const pct = Math.round((state.opacity[q.key] ?? 1) * 100);
    boxes.set(q.box, (boxes.get(q.box) || "") + `<label class="quick-shade-row"><span>${escapeHtml(q.label)}</span>
      <input type="range" min="0" max="100" step="5" value="${pct}" data-shade="${q.key}" aria-label="${escapeHtml(q.label)}" />
      <span class="quick-shade-value" data-shade-value="${q.key}">${pct}%</span></label>`);
  }
  for (const id of new Set(QUICK_SHADES.map((q) => q.box))) {
    const el = getEl(id);
    if (!el) continue;
    const html = boxes.get(id) || "";
    const keys = QUICK_SHADES.filter((q) => q.box === id && q.on()).map((q) => q.key).join(",");
    if (el.dataset.keys !== keys) { // rebuild only when the set of sliders changes (keeps a slider being dragged)
      el.dataset.keys = keys;
      el.innerHTML = html;
      el.classList.toggle("hidden", !html);
      el.querySelectorAll("[data-shade]").forEach((inp: any) => inp.addEventListener("input", () => {
        const key = inp.dataset.shade;
        state.opacity[key] = Number(inp.value) / 100;
        const v = el.querySelector(`[data-shade-value="${key}"]`);
        if (v) v.textContent = `${inp.value}%`;
        const panel: any = getEl(`opacity-${key}`);
        if (panel) panel.value = inp.value;
        const pv = getEl(`opacity-${key}-value`);
        if (pv) pv.textContent = `${inp.value}%`;
        applyOpacity();
        saveOpacity();
      }));
    } else {
      el.querySelectorAll("[data-shade]").forEach((inp: any) => {
        const pct = String(Math.round((state.opacity[inp.dataset.shade] ?? 1) * 100));
        if (inp.value !== pct) inp.value = pct;
        const v = el.querySelector(`[data-shade-value="${inp.dataset.shade}"]`);
        if (v) v.textContent = `${pct}%`;
      });
    }
  }
}

function renderReliefControls(): void {
  syncQuickShades();
  const hs = getEl("toggle-hillshade");
  if (hs) hs.checked = state.hillshade;
  const ec = getEl("toggle-elevation");
  if (ec) ec.checked = state.elevationColours;
  getEl("elevation-legend")?.classList.toggle("hidden", !state.elevationColours);
  const t3 = getEl("toggle-terrain3d");
  if (t3) t3.checked = state.terrain3d;
  getEl("terrain3d-controls")?.classList.toggle("hidden", !state.terrain3d);
  const ex = getEl("terrain-exaggeration");
  if (ex) ex.value = String(state.exaggeration);
  const exv = getEl("terrain-exaggeration-value");
  if (exv) exv.textContent = `${state.exaggeration}×`;
}

function renderImageryControls(): void {
  const row = getEl("imagery-row");
  if (!row) return;
  row.classList.toggle("hidden", state.basemap !== "gibs");
  const today = isoDate(new Date());
  for (const id of ["gibs-date", "gibs-compare-date"]) {
    const inp = getEl(id);
    if (inp) inp.max = today;
  }
  const a = getEl("gibs-date");
  if (a) a.value = state.gibsDate;
  const b = getEl("gibs-compare-date");
  if (b) b.value = state.gibsCompareDate;
  const cmp = getEl("toggle-gibs-compare");
  if (cmp) cmp.checked = state.gibsCompare;
  getEl("gibs-compare-row")?.classList.toggle("hidden", !state.gibsCompare);
}

function setGibsTiles(map: any, sourceId: string, date: string): void {
  const src = map && map.getSource(sourceId);
  if (src && typeof src.setTiles === "function") src.setTiles(gibsTiles(date));
}

/** Second, non-interactive map that shows the comparison date to the right of a swipe line. */
function setCompare(on: boolean): void {
  const map = state.mapInstance;
  state.gibsCompare = on && state.basemap === "gibs" && Boolean(map);
  const host = getEl("maplibre-container");
  let wrap = getEl("compare-wrap");
  if (!state.gibsCompare) {
    if (state.compareMap) {
      try {
        state.compareMap.remove();
      } catch (_err) {
        // already gone
      }
      state.compareMap = null;
    }
    wrap?.remove();
    renderImageryControls();
    return;
  }
  const maplibre = (window as any).maplibregl;
  if (!maplibre || !host) return;
  if (state.terrain3d) {
    state.terrain3d = false;
    applyRelief();
  }
  if (map.getPitch() !== 0 || map.getBearing() !== 0) map.jumpTo({ pitch: 0, bearing: 0 });
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.id = "compare-wrap";
    wrap.innerHTML = `<div id="compare-map"></div><div id="compare-line" aria-hidden="true"></div>
      <span class="compare-tag compare-tag-a" id="compare-tag-a"></span><span class="compare-tag compare-tag-b" id="compare-tag-b"></span>
      <input type="range" id="compare-swipe" min="0" max="100" step="1" aria-label="Swipe between the two imagery dates" />`;
    host.appendChild(wrap);
    state.compareMap = new maplibre.Map({
      container: "compare-map",
      interactive: false,
      attributionControl: false,
      center: map.getCenter(),
      zoom: map.getZoom(),
      style: {
        version: 8,
        sources: { b: { type: "raster", tiles: gibsTiles(state.gibsCompareDate), tileSize: 256, maxzoom: GIBS_MAXZOOM } },
        layers: [{ id: "bg", type: "background", paint: { "background-color": "#d9e8f2" } }, { id: "b", type: "raster", source: "b" }],
      },
    });
    const sync = () => state.compareMap && state.compareMap.jumpTo({ center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() });
    map.on("move", sync);
    const swipe = getEl("compare-swipe");
    swipe?.addEventListener("input", () => {
      state.comparePos = Number(swipe.value);
      positionCompare();
    });
  }
  setGibsTiles(state.compareMap, "b", state.gibsCompareDate);
  positionCompare();
  renderImageryControls();
}

function positionCompare(): void {
  scheduleUrlSync();
  const pos = state.comparePos;
  const m = getEl("compare-map");
  if (m) m.style.clipPath = `inset(0 0 0 ${pos}%)`;
  const line = getEl("compare-line");
  if (line) line.style.left = `${pos}%`;
  const swipe = getEl("compare-swipe");
  if (swipe) swipe.value = String(pos);
  const a = getEl("compare-tag-a");
  if (a) a.textContent = `◀ ${state.gibsDate}`;
  const b = getEl("compare-tag-b");
  if (b) b.textContent = `${state.gibsCompareDate} ▶ (imagery only)`;
}

/** Imagery is published days after capture: start from the newest day that actually has tiles. */
async function findLatestImageryDate(): Promise<void> {
  const today = isoDate(new Date());
  for (const d of candidateDates(today, 21)) {
    try {
      const res = await fetch(gibsTiles(d)[0].replace("{z}", "0").replace("{y}", "0").replace("{x}", "0"), { mode: "cors" });
      if (res.ok) {
        if (state.gibsDateFromLink) return;
        state.gibsDate = d;
        if (!validImageryDate(state.gibsCompareDate, today) || state.gibsCompareDate >= d) state.gibsCompareDate = addDays(d, -182);
        setGibsTiles(state.mapInstance, "basemap-gibs", d);
        renderImageryControls();
        return;
      }
    } catch (_err) {
      return;
    }
  }
}

function bindReliefControls(): void {
  getEl("toggle-hillshade")?.addEventListener("change", (e: any) => {
    state.hillshade = Boolean(e.target.checked);
    applyRelief();
  });
  getEl("toggle-elevation")?.addEventListener("change", (e: any) => {
    state.elevationColours = Boolean(e.target.checked);
    applyRelief();
  });
  getEl("toggle-terrain3d")?.addEventListener("change", (e: any) => {
    const on = Boolean(e.target.checked);
    const map = state.mapInstance;
    if (on) {
      // terrain first, then tilt: the terrain is never changed in the middle of the camera move
      state.terrain3d = true;
      setCompare(false);
      applyRelief();
      if (map && map.getPitch() < 10) requestAnimationFrame(() => map.easeTo({ pitch: 55, duration: 800 }));
    } else {
      // as "Back to 2D": flatten first, then drop the terrain
      state.terrain3d = false;
      renderReliefControls();
      if (map && map.getPitch() > 1) {
        map.once("moveend", () => applyRelief());
        map.easeTo({ pitch: 0, bearing: 0, duration: 600 });
      } else applyRelief();
    }
  });
  const ex = getEl("terrain-exaggeration");
  if (ex) {
    ex.min = String(TERRAIN_EXAGGERATION.min);
    ex.max = String(TERRAIN_EXAGGERATION.max);
    ex.step = String(TERRAIN_EXAGGERATION.step);
    ex.addEventListener("input", () => {
      state.exaggeration = Number(ex.value);
      renderReliefControls();
      // one terrain update per frame while the slider is dragged
      if (!terrainFrame) terrainFrame = requestAnimationFrame(() => { terrainFrame = 0; applyRelief(); });
    });
  }
  getEl("terrain-2d")?.addEventListener("click", () => {
    const map = state.mapInstance;
    // Flatten first, then drop the terrain: changing terrain in the middle of a camera animation can stall it.
    state.terrain3d = false;
    if (!map) return;
    map.once("moveend", () => applyRelief());
    map.easeTo({ pitch: 0, bearing: 0, duration: 600 });
  });
  getEl("gibs-date")?.addEventListener("change", (e: any) => {
    const v = String(e.target.value);
    if (!validImageryDate(v, isoDate(new Date()))) return;
    state.gibsDate = v;
    setGibsTiles(state.mapInstance, "basemap-gibs", v);
    positionCompare();
  });
  getEl("gibs-compare-date")?.addEventListener("change", (e: any) => {
    const v = String(e.target.value);
    if (!validImageryDate(v, isoDate(new Date()))) return;
    state.gibsCompareDate = v;
    if (state.compareMap) setGibsTiles(state.compareMap, "b", v);
    positionCompare();
  });
  getEl("toggle-gibs-compare")?.addEventListener("change", (e: any) => setCompare(Boolean(e.target.checked)));
  renderOpacityControls();
  renderReliefControls();
  renderImageryControls();
  if (state.basemap === "gibs") ensureLatestImageryDate();
}

let imageryDateChecked = false;
/** Ask NASA for the newest published day only when dated imagery is actually chosen. */
function ensureLatestImageryDate(): void {
  if (imageryDateChecked) return;
  imageryDateChecked = true;
  findLatestImageryDate().catch(() => undefined);
}

// --- Stage 12d: printable basin and country reports -------------------------------------------------

/** Attribution HTML as plain text (tags removed, common entities decoded) for canvas and print. */
/** 2026-12-19: the map credit names HydroBASINS without a level: one release's sources serve every level, so a fixed
 *  "Level 6" was wrong once the map drew level 8 (the Layers panel names the level shown). */
function basinCredit(text: unknown): string {
  return String(text ?? "").replace(/(HydroBASINS v1c) Level \d+/g, "$1")
    // over all fishes the open map's own download is not what is shown
    .replace(/^GBIF\.org \([^)]*\)/, (one) => `<span class="one-map">${one}</span><span class="every-map">GBIF.org (<a href="https://basinmap.org/?report=maps" target="_blank" rel="noopener noreferrer">one download for each map</a>)</span>`);
}

function plainAttribution(html: unknown): string {
  return String(html || "")
    .replace(/<[^>]+>/g, "")
    .replace(/&copy;/g, "©")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function reportParams(): Record<string, string> | undefined {
  const r = state.report;
  if (!r) return undefined;
  if ((r as any).kind === "maps") return { report: "maps" };
  if ((r as any).kind === "nospecies" || (r as any).kind === "view" || (r as any).kind === "gaps") return undefined;
  if (r.kind === "country") return { report: "country", country: r.country.code };
  if (r.kind === "countries") return { report: "countries", countries: r.codes.join(",") };
  if (r.kind === "species") return { report: "species", species: String(r.row.key) };
  const props: any = r.props;
  const shardPath = String(props.shard_path || r.shard?.basin?.shard_path || "");
  return { report: "basin", level: r.level, basin: String(props.hybas_id), shard: shardPath };
}

/** Link that opens the current view with the current report open. */
function reportPageLink(): string {
  return state.report ? viewLink(true) : "";
}

// --- Stage 13: the whole view in the page address -----------------------------------------------------

function collectView(withReport: boolean): ViewState {
  const map = state.mapInstance;
  const mm = selectedMonthly();
  const v: ViewState = {
    dataset: state.dataset ? state.dataset.id : undefined,
    report: withReport ? reportParams() : undefined,
    hide: [!state.showBasins ? "basins" : "", !state.showOccurrences ? "records" : "", !state.showApproved ? "approved" : ""].filter(Boolean),
    level: state.levelMode,
    metric: state.selectedMetric !== DEFAULT_METRIC ? state.selectedMetric : undefined,
    together: (onOpeningView() && !overEveryMap(state.selectedMetric)) || undefined,
    month: mm && mm.kind === "monthly" ? state.monthIndex : undefined,
    lockScale: mm && mm.kind === "monthly" && state.monthScale === "lock" ? true : undefined,
    monthScale: mm && mm.kind === "monthly" && (state.monthScale === "month" || state.monthScale === "tropical") ? state.monthScale : undefined, // 2026-12-13
    threshold: mm && mm.season && state.seasonThreshold[mm.season] !== SEASON_DEFAULTS[mm.season] ? state.seasonThreshold[mm.season] : undefined,
    seasonTotal: mm && mm.season && state.seasonMeasure === "total" ? true : undefined,
    background: state.basemap !== DEFAULT_BASEMAP ? state.basemap : undefined,
    date: state.basemap === "gibs" ? state.gibsDate : undefined,
    compare: state.gibsCompare || undefined,
    date2: state.gibsCompare ? state.gibsCompareDate : undefined,
    comparePos: state.gibsCompare ? state.comparePos : undefined,
    hillshade: state.hillshade || undefined,
    elevation: state.elevationColours || undefined,
    terrain: state.terrain3d ? state.exaggeration : undefined,
    opacity: opacityDiff(state.opacity),
    pin: state.pinned ? pinParam() : undefined,
    records: encodeFilters(state.recordFilters) || undefined,
    spread: state.spread.on ? state.spread.until : undefined,
    risk: state.trace.kind === "risk" ? state.trace.basis : undefined,
    // 2026-12-26: also this map's default when it was chosen and changes the taxon shown (a small family by genus)
    // 2026-12-27: the automatic view is the site's default and is left out; a colouring chosen by hand is always named
    dots: dots.auto && !dots.only ? (embedMode ? "auto" : undefined) : !embedMode && dots.chosen ? dots.mode || undefined : dots.mode && (dots.mode !== dots.def || (state.selection && selectionColouring(selectedRows()) !== selectionColouring(selectedRows(), ""))) ? dots.mode : undefined,
    dotsOnly: dotsGrouping() && dots.only ? dots.only : undefined,
    fadeOthers: fadeKind() ? true : undefined,
    hideLivebearers: hideLivebearers || undefined,
    springs: Boolean(springsPath() && (getEl("toggle-springs") as any)?.checked) || undefined,
    show: [["rivers", riversTilesPath(riversShared)], ["lakes", lakesTilesPath(lakesShared)]].filter(([k, path]) => path && (getEl(`toggle-${k}`) as any)?.checked).map(([k]) => String(k)),
    lake: pickedLake?.id,
    place: state.placeFilter ? state.placeFilter.codes : undefined,
    overlays: state.overlaySel.filter((id) => !state.overlays.get(id)?.auto), // a link lays its own maps on again
    placeMode: state.placeFilter ? state.placeFilter.mode : undefined,
    trace: state.trace.kind && state.trace.kind !== "risk" && state.trace.kind !== "upsp" && state.trace.kind !== "climate" ? { kind: state.trace.kind, level: state.trace.level, id: state.trace.id,
      main: /^\d{6,12}$/.test(state.trace.main) ? state.trace.main : "" } : undefined,
  };
  if (state.selection && ["family", "genus", "species", "synonym", "common", "subspecies"].includes(state.selection.kind)) {
    v.taxon = { kind: state.selection.kind, label: state.selection.label };
  } else if (state.selection && (state.selection as any).taxaFromLink) {
    const t = (state.selection as any).taxaFromLink; // 2026-12-13: several groups stay in the address
    if ((state.selection as any).groupLabel) v.groupLabel = (state.selection as any).groupLabel; // 2026-12-25
    v.taxon = t[0];
    if (t.length > 1) v.moreTaxa = t.slice(1);
  } else if (state.selection && state.selection.kind === "group" && (state.selection as any).fromSpeciesLink && ((state.selection as any).linkKeys || state.selection.speciesKeys).length >= 2) {
    v.species = ((state.selection as any).linkKeys || state.selection.speciesKeys).map(String); // 2026-12-13: the whole linked list, so the address still names the species on other maps
    if ((state.selection as any).groupLabel) v.groupLabel = (state.selection as any).groupLabel; // 2026-12-19
  }
  if (pointsFile) { v.pointsUrl = pointsFile.url; if (pointsFile.label) v.pointsLabel = pointsFile.label; } // 2026-12-19
  const span = state.manifest ? (state.manifest as any).temporal_coverage : null;
  const y0 = span && span.min_year > 0 ? span.min_year : 1900;
  const y1 = span && span.max_year > 0 ? span.max_year : new Date().getFullYear();
  if (state.minYear !== y0 || state.maxYear !== y1) v.years = [state.minYear, state.maxYear];
  if (state.usingMapLibre && map) {
    const c = map.getCenter();
    v.camera = { lng: c.lng, lat: c.lat, zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
  } else if (state.initialView.camera && (state.selection?.label || "") === (state.initialView.taxon?.label || "")) v.camera = state.initialView.camera; // a link opened without WebGL keeps its place
  return v;
}

let pinnedShard = "";
function pinParam(): { level: string; id: string; shard: string } | undefined {
  const p = state.pinned;
  return p && pinnedShard ? { level: p.level, id: p.id, shard: pinnedShard } : undefined;
}

/** 2026-12-18: where links that leave the frame start: this page's address on basinmap, else https://basinmap.org/
 * (a host may serve the embed from its own address; embed.ts siteBase). */
function siteHome(): string {
  return siteBase(window.location.origin, window.location.pathname);
}

/** 2026-12-18: in a frame on another site, or served from another site's address: photos follow the embed rule
 * (non-commercial ones as links only) also when the frame shows the full site. */
function offsiteFrame(): boolean {
  if (window.parent === window) return false;
  if (!isSiteOrigin(window.location.origin)) return true;
  try {
    return !isSiteOrigin(window.parent.location.origin);
  } catch (_err) {
    return true; // another site's page: its address cannot be read
  }
}

function photoEmbedRule(): boolean {
  return embedMode || offsiteFrame();
}

/** A view link on basinmap's address; local: on this page's own address (the frame's history only). */
function viewLink(withReport: boolean, embed?: boolean, local = false): string {
  const v = collectView(withReport);
  if (embed) v.embed = true;
  if (embed && dots.auto && !dots.only) v.dots = "auto"; // 2026-12-27: an embed follows the zoom only when its address says so
  else if (!embedMode && state.report?.kind === "basin" && levelOfBasin(String(state.report.props.hybas_id)) === state.report.level) v.river = String(state.report.props.hybas_id);
  if (embed && embedCompact) v.compact = true; // 2026-12-13
  if (embed && embedLayers) v.layerControls = true; // 2026-12-13
  if (embed && embedCaptionText) v.caption = embedCaptionText; // 2026-12-13
  if (embed && embedTourAt) v.tourAt = embedTourAt; // 2026-12-14
  if (embed && embedTourText) v.tourText = embedTourText;
  const q = encodeView(v);
  return `${local ? `${window.location.origin}${window.location.pathname}` : siteHome()}${q ? `?${q}` : ""}`;
}

// --- Stage 19 part 1: share dialog and embedded maps ------------------------------------------------

let embedMode = false;
let embedClimateDefault = false; // 2026-12-13: lighter basin colours under the dots for the default climate colouring
const EMBED_CLIMATE_METRIC = "env_air_temp_c";
let embedCompact = false;
let embedLayers = false;
let embedCaptionText = ""; // 2026-12-13: caption=...
let embedTourAt: number[] | null = null; // 2026-12-14: tb=lon,lat: the tour's place
let embedTourText = ""; // 2026-12-14: tt=: what the tour says there

/**
 * 2026-12-13: controls=layers: a Layers button in the embed bar opens a panel holding the site's own "Colour basins by"
 * row (with its month and season controls) and the background map row, moved out of the hidden side panel, so every
 * colouring and background works as on the full site.
 */
function setupEmbedLayers(bar: Element): void {
  const panel = document.createElement("div");
  panel.id = "embed-layers";
  panel.className = "embed-layers hidden";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Map layers");
  const head = document.createElement("div");
  head.className = "embed-layers-head";
  head.innerHTML = `<strong>Map layers</strong><button type="button" class="btn btn-small btn-ghost" id="embed-layers-close" aria-label="Close map layers">✕</button>`;
  panel.appendChild(head);
  const colour = document.querySelector(".form-row.layer-colour");
  const basemapRow = getEl("select-basemap")?.closest(".form-row");
  // 2026-12-19: also the basin detail (Level 3, 6 or 8 instead of automatic) and the shared layers (rivers, lakes,
  // springs, US watersheds) with the basins switch; each row keeps its own shown/hidden state
  const extra = ["basin-level-row", "toggle-basins", "rivers-toggle-row", "river-temp-toggle-row", "lakes-toggle-row", "springs-toggle-row", "huc8-toggle-row"]
    .map((id) => { const el = getEl(id); return el && el.tagName === "INPUT" ? el.closest("label") : el; });
  for (const el of [colour, getEl("climate-controls"), getEl("basin-level-row") ? extra[0] : null, basemapRow, getEl("imagery-row"), ...extra.slice(1)]) if (el) panel.appendChild(el);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "embed-layers-btn";
  btn.className = "embed-layers-btn";
  btn.textContent = "Layers";
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", "embed-layers");
  const toggle = (open: boolean) => {
    panel.classList.toggle("hidden", !open);
    btn.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("embed-layers-open", open); // 2026-12-14: the tour caption moves clear of it
  };
  btn.addEventListener("click", () => toggle(panel.classList.contains("hidden")));
  head.querySelector("#embed-layers-close")?.addEventListener("click", () => toggle(false));
  bar.insertBefore(btn, bar.firstChild);
  bar.parentElement?.appendChild(panel);
}
let overlayParent: string | null = null;
let refreshHostOverlayColours: HostOverlay | null = null;
let openedOnHostPoints = false; // 2026-12-24: the map was made at the host's fit: the address's own fits do not move it off
let hostColourPalette: { entries: KeyEntry[]; groups: DotGroup[] | null; colours: Map<string, string> } | null = null;
let hostSpeciesNames: { rows: SpeciesRow[]; keys: Map<string, string | null> } | null = null;

function hostLocalityColour({ key, name }: HostOverlayTaxon): string | null {
  const entries = state.keyEntries;
  const groups = dotsGrouping() ? dots.view : null;
  const rows = state.speciesRows;
  if (!hostSpeciesNames || hostSpeciesNames.rows !== rows) {
    const keys = new Map<string, string | null>();
    for (const row of rows) {
      if (typeof row.name !== "string") continue;
      const label = row.name.trim().replace(/ +/g, " ").toLowerCase();
      const id = String(row.key);
      keys.set(label, keys.has(label) && keys.get(label) !== id ? null : id);
    }
    hostSpeciesNames = { rows, keys };
  }
  if (!hostColourPalette || hostColourPalette.entries !== entries || hostColourPalette.groups !== groups) {
    const colours = new Map<string, string>();
    for (const entry of entries) colours.set(String(entry.key), entry.color);
    for (const group of groups || []) for (const id of group.keys) colours.set(String(id), group.colour);
    hostColourPalette = { entries, groups, colours };
  }
  const resolved = key && state.rowByKey.has(key) ? key : hostSpeciesNames.keys.get(name);
  if (!resolved) return null;
  const fallback = entries.length ? null : groups ? OTHER_GROUP_COLOUR : OCCURRENCE_COLOR;
  return hostColourPalette.colours.get(resolved) || fallback;
}

let hostTaxonMatched = false;

/** Whether the one taxon an address names has records on this map (basinmap:ready says so to a host with points). */
function viewTaxonMatched(v: ViewState): boolean {
  if (!overlayParent || !v.taxon || (v.moreTaxa && v.moreTaxa.length)) return false;
  const keys = new Set<any>(selectionOfView(v)?.speciesKeys || []);
  return Boolean(selectionBounds(state.speciesRows.filter((r) => keys.has(r.key))));
}

// --- 2026-12-19: points= : a club's own points from a GeoJSON file named in the address --------------------------
// Read in the visitor's browser each time (never stored by basinmap); drawn as diamonds coloured like the dots, with a
// switch and a "from <site>" line in the map key and the site in the map credits. Works in embeds and on the full map.

interface PointsFileState {
  url: string; host: string; label: string; status: "loading" | "ready" | "error";
  count: number; skipped: number; capped: number; visible: boolean; error: string;
}
let pointsFile: PointsFileState | null = null;
/** 2026-12-24: where the map opens, known before it is made; null: all of this map's records. */
let openingView: any = null;
let countriesArrived: () => void = () => undefined;
const countriesHere: Promise<void> = new Promise((res) => { countriesArrived = res; });

/** An address that shows a place, a taxon or species, with no camera of its own. */
function opensSomewhere(v: ViewState): boolean {
  if (v.camera || new URLSearchParams(window.location.search).get("report")) return false;
  return Boolean(v.taxon || (v.species && v.species.length >= 2) || (v.place && v.place.length));
}

function boxOfSelection(entry: TaxonEntry | null): number[] | null {
  if (!entry) return null;
  const keys = new Set<any>(entry.speciesKeys);
  return speciesFitBox(state.speciesRows.filter((r) => keys.has(r.key)), (entry as any).bbox, entry.kind);
}

function openingViewOf(v: ViewState): any {
  if (v.camera) return { center: [v.camera.lng, v.camera.lat], zoom: v.camera.zoom, bearing: v.camera.bearing || 0, pitch: v.camera.pitch || 0 };
  // 2026-12-24: a host's points that are here already, with the records of the one taxon shown (as its fit does later)
  const one = v.taxon && !(v.moreTaxa && v.moreTaxa.length) ? boxOfSelection(selectionOfView(v)) : null;
  const host = refreshHostOverlayColours && !new URLSearchParams(window.location.search).get("report")
    ? refreshHostOverlayColours.openingFit(one, getEl("maplibre-container")) : null;
  if (host) {
    openedOnHostPoints = true;
    return { bounds: host.bounds, fitBoundsOptions: { padding: host.padding, maxZoom: nearestFor(selectionOfView(v)) } };
  }
  if (!opensSomewhere(v)) return null;
  const doc = placesDoc();
  const kept = v.place && v.place.length ? resolveOverlap(parseCountryCodes(v.place.join(",")), doc).codes : [];
  const place = kept.length && doc && placeFilterAvailable(kept) ? combineCountries(doc, kept) : null;
  const bb: any = place ? place.bbox : boxOfSelection(selectionOfView(v));
  if (!Array.isArray(bb) || bb.length !== 4 || !bb.every((n: any) => Number.isFinite(Number(n)))) return null;
  const pad = bb[0] === bb[2] && bb[1] === bb[3] ? 0.5 : 0;
  return { bounds: [[bb[0] - pad, bb[1] - pad], [bb[2] + pad, bb[3] + pad]], fitBoundsOptions: { padding: 48, maxZoom: nearestFor(selectionOfView(v)) } };
}

/** Moves made while the page opens do not fly: the map is already there, or goes there at once. */
function fitTime(): number {
  return state.viewReady ? 800 : 0;
}

let userMovedMap = false; // 2026-12-19: the visitor moved the map (a late fit then leaves it alone)
let pointsLayer: PointLayer | null = null;
const POINTS_FILE_BYTES = 5_000_000;

/** The records of the taxon shown, for fitting the view to a points file; none when the address sets the camera. */
function pointsRecordBounds(): number[] | null {
  if (state.initialView.camera || !state.selection) return null;
  return fitRecordBounds();
}

/** 2026-12-19: the records box for fitting beside a host's or file's points: several species -> the main ones only
 * (mainRecordsBounds); one species -> its box (far-flagged records already left out). */
function fitRecordBounds(): number[] | null {
  const rows = selectedRows();
  const own: any = (state.selection as any)?.bbox;
  return speciesFitBox(rows, own);
}

/** 2026-12-19: where to fit for these species: the main species' records (mainRecordsBounds), kept to their home
 * region (regionFitBounds, from countries.json). A country or basin selection's own box (`own`) is used as it is. */
/** The closest view the page picks itself for what is shown (the one rule for sensitive species: sensitive.ts). */
let sensitiveReady: Promise<unknown> = Promise.resolve();
const nearestFor = (entry: any): number => nearestZoom(state.sensitive, entry?.speciesKeys || []);

function speciesFitBox(rows: SpeciesRow[], own?: any, ofKind?: string): number[] | null {
  const kind = ofKind !== undefined ? ofKind : state.selection ? String((state.selection as any).kind || "") : "";
  if (Array.isArray(own) && own.length === 4 && (kind === "country" || kind === "basin")) return own.map(Number);
  // 2026-12-31: a genus is seen whole: by the most recorded species alone, Sinogastromyzon opened on Taiwan and left out China and
  // Vietnam. Only when that would show half the world (strays on other continents) do the main species decide, as for a family.
  if (kind === "genus" && rows.length > 1) {
    const whole = regionFitBounds(rows.map((r) => String(r.key)), state.countries, selectionBounds(rows), 0.85, speciesLiteDoc ? (key, code) => strayInCountry(liteOf(speciesLiteDoc, key).away, code) : undefined);
    if (Array.isArray(whole) && whole.length === 4 && Number(whole[2]) - Number(whole[0]) <= 120) return whole.map(Number);
  }
  const base = rows.length > 1 ? mainRecordsBounds(rows) : Array.isArray(own) && own.length === 4 ? own.map(Number) : selectionBounds(rows);
  const bb = regionFitBounds(rows.map((r) => String(r.key)), state.countries, base, 0.85, speciesLiteDoc ? (key, code) => strayInCountry(liteOf(speciesLiteDoc, key).away, code) : undefined);
  return Array.isArray(bb) && bb.length === 4 ? bb.map(Number) : null;
}

async function startPointsFile(): Promise<void> {
  const v = state.initialView;
  if (!v.pointsUrl || !state.usingMapLibre) return;
  const host = pointsFileHost(v.pointsUrl);
  pointsFile = { url: v.pointsUrl, host, label: v.pointsLabel || "", status: "loading", count: 0, skipped: 0, capped: 0, visible: true, error: "" };
  renderMapKey();
  let doc: any = null;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 12000);
    const res = await fetch(v.pointsUrl, { credentials: "omit", referrerPolicy: "no-referrer", mode: "cors", signal: ctl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`the file answered ${res.status}`);
    if (Number(res.headers.get("content-length") || 0) > POINTS_FILE_BYTES) throw new Error("the file is larger than 5 MB");
    const text = await res.text();
    if (text.length > POINTS_FILE_BYTES) throw new Error("the file is larger than 5 MB");
    doc = JSON.parse(text);
  } catch (err: any) {
    pointsFile.status = "error";
    pointsFile.error = err && /answered|larger/.test(String(err.message)) ? String(err.message)
      : "the file could not be read (its site must allow other sites to read it, and it must be GeoJSON)";
    renderMapKey();
    return;
  }
  const parsed = parsePointsFile(doc);
  if (!parsed) {
    pointsFile.status = "error";
    pointsFile.error = "the file is not a GeoJSON FeatureCollection";
    renderMapKey();
    return;
  }
  Object.assign(pointsFile, { status: "ready", count: parsed.count, skipped: parsed.skipped, capped: parsed.capped });
  pointsLayer = createPointLayer(POINTS_LAYER, () => state.usingMapLibre ? state.mapInstance : null, pointsRecordBounds, hostLocalityColour, {
    attribution: `Points: ${escapeHtml(host)}`,
    labelFont: LETTER_FONT,
    grace: dotGrace,
    nearest: () => nearestFor(state.selection),
    click: (props, lngLat) => {
      const lib = (window as any).maplibregl;
      if (!props || !props.name || !state.mapInstance || !lib) return;
      new lib.Popup({ closeButton: true, closeOnClick: true, offset: 10, className: "species-tip", maxWidth: "260px" })
        .setLngLat(lngLat).setText(`${props.name} (from ${host})`).addTo(state.mapInstance);
    },
  });
  pointsLayer.set({ visible: true, fit: !state.initialView.camera, points: parsed.points });
  renderMapKey();
}

/** The points file's line in the map key: a switch, its count and where the points come from. */
function pointsKeyHtml(): string {
  const pf = pointsFile;
  if (!pf) return "";
  const what = escapeHtml(pf.label || "Points");
  const own = /(^|\.)basinmap\.org$/.test(pf.host); // 2026-12-19: the site's own sample file
  const from = `<span class="mk-pts-src">from ${escapeHtml(pf.host)}${own ? "" : ", not basinmap.org"}</span>`;
  if (pf.status === "loading") return `<div class="mk-pts"><span class="mk-pts-diamond"></span>${what}: loading… ${from}</div>`;
  if (pf.status === "error") return `<div class="mk-pts mk-pts-error"><span class="mk-pts-diamond"></span>${what}: ${escapeHtml(pf.error)}. ${from}</div>`;
  const extra = pf.capped ? ` (first ${pf.count.toLocaleString("en-US")} shown)` : "";
  return `<div class="mk-pts"><label><input type="checkbox" data-mk-pts${pf.visible ? " checked" : ""}> <span class="mk-pts-diamond"></span>${what} <span class="mk-n">${pf.count.toLocaleString("en-US")}</span>${extra}</label> ${from}</div>`;
}

/** 2026-12-18: the records of the taxon an embed shows, for a host's fit request; none when the host set the camera
 * in the address (v=) or the taxon's records are not drawn. */
function hostRecordBounds(): number[] | null {
  if (state.initialView.camera || !hostTaxonMatched || !state.selection) return null; // v=lon,lat,zoom in the address wins
  return fitRecordBounds();
}

/** A view address with its basin colouring stated (m=none when outlines only), for embeds. */
function withMetric(link: string): string {
  if (!link || /[?&]m=/.test(link)) return link;
  const hash = link.indexOf("#");
  const [base, frag] = hash >= 0 ? [link.slice(0, hash), link.slice(hash)] : [link, ""];
  return `${base}${base.includes("?") ? "&" : "?"}m=${encodeURIComponent(state.selectedMetric)}${frag}`;
}

/** How a report describes the basin colouring (2026-12-13: or that basins are outlines only). */
function colourNote(shown: MetricDef): string {
  return shown.kind === "none" ? "basins drawn as outlines" : `basin colors show “${shown.label}”`;
}

/** 2026-12-14: the map credits' height as --credits-h (styles.css lifts the legends above them). Several maps'
 * credits wrap to two or three lines in a narrow frame; a fixed offset let the dot key cover them. */
function watchCredits(): void {
  if (typeof ResizeObserver === "undefined") return;
  let tries = 0;
  const hook = () => {
    const el = document.querySelector(".maplibregl-ctrl-bottom-right") as HTMLElement | null;
    if (!el) { if (tries++ < 40) setTimeout(hook, 250); return; }
    const set = () => {
      const h = el.getBoundingClientRect().height;
      document.body.style.setProperty("--credits-h", `${Math.max(18, Math.round(h))}px`);
      keepKeyClear();
    };
    new ResizeObserver(set).observe(el);
    set();
  };
  hook();
}

/** A key taller than its box scrolls: then the keyboard can reach it too (2026-12-25). */
function legendByKeys(): void {
  const legend = getEl("hud-legend");
  if (!legend) return;
  if (legend.scrollHeight > legend.clientHeight + 1) { legend.tabIndex = 0; legend.setAttribute("role", "group"); legend.setAttribute("aria-label", "Map key"); }
  else for (const a of ["tabindex", "role", "aria-label"]) legend.removeAttribute(a);
}

function watchLegendHeight(): void {
  const legend = getEl("hud-legend");
  if (legend) {
    new MutationObserver(() => requestAnimationFrame(legendByKeys)).observe(legend, { childList: true, attributes: true, attributeFilter: ["class"] });
    if ("ResizeObserver" in window) new ResizeObserver(legendByKeys).observe(legend);
  }
}

/** 2026-12-14: in an embed, when the dot key and the colour legend together fill most of the frame's height (a long
 * band legend such as "Few GBIF records" under a long key), the key folds to its title so the legend stays readable.
 * The visitor's + opens it again and it stays open. */
let keyUserOpened = false;
function keepKeyClear(): void {
  if (!embedMode || mapKeyFolded || mapKeyAutoFolded || keyUserOpened) return;
  const hud = document.querySelector(".map-overlay-hud") as HTMLElement | null;
  const legend = getEl("hud-legend");
  if (!hud || !legend || legend.classList.contains("hidden")) return;
  if (hud.getBoundingClientRect().height > window.innerHeight * 0.55) {
    mapKeyAutoFolded = true;
    renderMapKey();
  }
}

/** 2026-12-14: index.html hides an embed (html.embed-boot) until its map has drawn, so the frame shows the host page's
 * preview, not the full site's panels or an empty map; then the host hears basinmap:drawn. */
function revealEmbedWhenDrawn(): void {
  let shown = false;
  let drawn = false;
  const show = () => {
    if (shown) return;
    shown = true;
    document.documentElement.classList.remove("embed-boot");
    chipBaseline = new Set(allFilterChips().map(chipKey)); // 2026-12-20: what the host set up gets no chip
    renderFilterChips();
  };
  const sendDrawn = () => postToHost({ type: "basinmap:drawn", version: EMBED_API_VERSION, instanceId: INSTANCE_ID });
  // 2026-12-24: the asked-for view with its basins and records is what counts; background imagery may still be loading.
  // (It was the map's first "idle", every tile of everything.) The limits count time on screen only (visibletime.ts): a
  // frame out of sight draws nothing, and was reported as drawn when they ran out. Without a picture there is no drawn:
  // a map on screen that has drawn nothing by the last limit is shown as it is and reported as mapUnavailable, and
  // drawn still follows if it recovers.
  const clock = startVisibleClock();
  let hooked: any = null;
  let frames = 0; // pictures made with the style read (before that MapLibre draws an empty canvas)
  let framesBefore = -1; // how many of them came before the view was set
  let settled = 0;
  const wait = setInterval(() => {
    const m: any = state.usingMapLibre ? state.mapInstance : null;
    const seen = clock.elapsed();
    if (m && hooked !== m) { hooked = m; m.on("render", () => { if (styleUsable(m)) frames++; }); }
    if (state.viewReady && framesBefore < 0) framesBefore = frames;
    const simplified = state.viewReady && !m && seen > 0; // the map without WebGL, or its notice: on screen as it is
    if (m && state.viewReady) settled = frames - framesBefore >= 2 && askedForDrawn(m) ? settled + 1 : 0;
    const late = frames > 0 && (seen >= START_LIMIT_MS || (state.viewReady && seen >= VIEW_DRAWN_LIMIT_MS));
    if (settled >= 2 || late || simplified) {
      clearInterval(wait);
      clock.stop();
      show();
      drawn = true;
      sendDrawn();
      return;
    }
    if (seen >= START_LIMIT_MS && !shown) { show(); reportMapStatus("basinmap:mapUnavailable", 0); }
    if (m && state.viewReady) m.triggerRepaint();
  }, 60);
  // Once, and only to a host that had not said hello before: hosts say hello on hearing drawn, and answering every hello
  // made the two call each other without end (2026-12-24, staging).
  let greeted = false;
  drawnAgain = () => {
    const late = drawn && !greeted;
    greeted = true;
    if (late) sendDrawn();
  };
}

/** 2026-12-24: a host whose script started after the map had drawn says hello (basinmap:host) and hears it again. */
let drawnAgain: () => void = () => undefined;

/** The basin layers switched on now. */
function basinLayersShown(map: any): string[] {
  return Object.values(state.levelLayers).flatMap((l: any) => [...l.fill, ...l.outline])
    .filter((id: string) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
}

/** The basins and records this view shows are on the map, and it is not moving. */
function askedForDrawn(map: any): boolean {
  try {
    if (map.isMoving() || recordsLoading(map)) return false;
    const basins = basinLayersShown(map);
    return [...new Set(basins.map((id: string) => map.getLayer(id).source))].every((src: any) => map.isSourceLoaded(src));
  } catch (_err) { return false; }
}

/** The map alone, for an iframe on a partner's site (?embed=1): set up before anything else draws. */
// --- 2026-12-21: a host's saved view (viewsnapshot.ts; embed.html#view-state) ---------------------------------------

/** What this map adds to the host bridge's capabilities, each feature on its own key. */
const HOST_EXTRA_CAPABILITIES: Record<string, any> = { viewState: { schema: SNAPSHOT_SCHEMA },
  imageExport: { schema: IMAGE_SCHEMA, formats: ["png"], scales: [1, 2], maxSide: EXPORT_MAX_SIDE, maxPixels: EXPORT_MAX_PIXELS } }; // 2026-12-21: stage 2

const SNAPSHOT_TOGGLES: Record<string, { input: string; row?: string }> = {
  records: { input: "toggle-occurrences" }, approved: { input: "toggle-approved" },
  rivers: { input: "toggle-rivers", row: "rivers-toggle-row" }, riverTemperature: { input: "toggle-river-temp", row: "rivers-toggle-row" },
  lakes: { input: "toggle-lakes", row: "lakes-toggle-row" }, springs: { input: "toggle-springs", row: "springs-toggle-row" },
  huc8: { input: "toggle-huc8", row: "huc8-toggle-row" },
};

function snapshotToggleAvailable(key: string): boolean {
  const t = SNAPSHOT_TOGGLES[key];
  const input: any = t ? getEl(t.input) : null;
  if (!input) return false;
  const row = t.row ? getEl(t.row) : null;
  return !row || !row.classList.contains("hidden");
}

/** The view as the visitor sees it now: from the renderer (camera) and the map's controls (everything else). */
function captureSnapshot(): ViewSnapshot | null {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map || !state.manifest) return null;
  const c = map.getCenter().wrap();
  const mm = selectedMonthly();
  const snap: ViewSnapshot = {
    schema: SNAPSHOT_SCHEMA,
    dataset: state.dataset ? state.dataset.id : "default",
    release: String(state.manifest.current_version || "") || undefined,
    camera: roundCamera({ lng: c.lng, lat: c.lat, zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() }),
    background: state.basemap,
    ...(state.basemap === "gibs" && state.gibsDate ? { date: state.gibsDate } : {}),
    hillshade: Boolean(state.hillshade),
    elevation: Boolean(state.elevationColours),
    terrain: state.terrain3d ? Number(state.exaggeration) || 1 : 0,
    basins: Boolean(state.showBasins),
    ...(/^(auto|\d{2})$/.test(state.levelMode || "auto") ? { level: state.levelMode || "auto" } : {}),
    ...(/^[a-z0-9_]{1,48}$/.test(state.selectedMetric || "") ? { metric: state.selectedMetric } : {}), // never an empty or odd value
    ...(mm && mm.kind === "monthly" ? { month: state.monthIndex, monthScale: state.monthScale } : {}),
    ...(mm && mm.season ? { threshold: state.seasonThreshold[mm.season], seasonTotal: state.seasonMeasure === "total" } : {}),
    opacity: Object.fromEntries(Object.entries(state.opacity).map(([k, v]) => [k, Math.round(Number(v) * 100) / 100])),
    layers: {},
  };
  for (const key of SNAPSHOT_LAYERS) if (snapshotToggleAvailable(key)) (snap.layers as any)[key] = Boolean((getEl(SNAPSHOT_TOGGLES[key].input) as any).checked);
  return snap;
}

/** Resolves once the map has drawn everything it is loading, or after `ms` (false then). */
function mapSettled(ms: number): Promise<boolean> {
  const map = state.mapInstance;
  if (!map) return Promise.resolve(false);
  return new Promise((done) => {
    let finished = false;
    const end = (v: boolean) => { if (!finished) { finished = true; done(v); } };
    const timer = setTimeout(() => end(false), ms);
    map.once("idle", () => { clearTimeout(timer); end(true); });
    map.triggerRepaint();
  });
}

let restoringView = false;

/** Apply a checked snapshot through the controls, so the panel and the map agree; the camera last, once the map has
 * settled. Each setting this map lacks (an older or other map's layer, colouring or level) is skipped and reported;
 * a failure in one setting does not stop the others. */
async function restoreSnapshot(s: ViewSnapshot): Promise<{ applied: string[]; skipped: { setting: string; reason: string }[]; rendered: boolean }> {
  const applied: string[] = [];
  const skipped: { setting: string; reason: string }[] = [];
  const step = (name: string, fn: () => boolean | string) => {
    try {
      const r = fn();
      if (r === true) applied.push(name);
      else skipped.push({ setting: name, reason: typeof r === "string" ? r : "not_available" });
    } catch (_err) {
      skipped.push({ setting: name, reason: "failed" });
    }
  };
  const setSelect = (id: string, value: string) => {
    const el: any = getEl(id);
    if (!el || ![...el.options].some((o: any) => o.value === value)) return false;
    if (el.value !== value) { el.value = value; el.dispatchEvent(new Event("change")); }
    return true;
  };
  const setCheck = (id: string, on: boolean) => {
    const el: any = getEl(id);
    if (!el) return false;
    if (Boolean(el.checked) !== on) { el.checked = on; el.dispatchEvent(new Event("change")); }
    return true;
  };
  const here = state.dataset ? state.dataset.id : "default";
  if (s.dataset && s.dataset !== here) skipped.push({ setting: "dataset", reason: "other_map" }); // the rest still applies where it can
  if (s.background !== undefined) step("background", () => setSelect("select-basemap", s.background!));
  if (s.date !== undefined) step("date", () => {
    if (state.basemap !== "gibs") return "not_used";
    state.gibsDate = s.date!;
    renderImageryControls();
    syncMapFiltersAndLayers();
    return true;
  });
  if (s.hillshade !== undefined) step("hillshade", () => setCheck("toggle-hillshade", s.hillshade!));
  if (s.elevation !== undefined) step("elevation", () => setCheck("toggle-elevation", s.elevation!));
  if (s.terrain !== undefined) step("terrain", () => {
    if (s.terrain) state.exaggeration = s.terrain;
    return setCheck("toggle-terrain3d", Boolean(s.terrain));
  });
  if (s.level !== undefined) step("level", () => setSelect("select-basin-level", s.level!));
  if (s.basins !== undefined) step("basins", () => setCheck("toggle-basins", s.basins!));
  if (s.metric !== undefined) step("metric", () => setSelect("select-metric", s.metric!));
  const mm = selectedMonthly();
  if (s.monthScale !== undefined) step("monthScale", () => {
    if (!mm || mm.kind !== "monthly") return "not_used";
    state.monthScale = s.monthScale!;
    renderClimateControls();
    updateChoropleth();
    return true;
  });
  if (s.month !== undefined) step("month", () => {
    if (!mm || mm.kind !== "monthly") return "not_used";
    stopPlayback();
    setMonth(s.month!);
    renderClimateControls();
    return true;
  });
  if (s.threshold !== undefined || s.seasonTotal !== undefined) step("season", () => {
    if (!mm || !mm.season) return "not_used";
    if (s.threshold !== undefined) state.seasonThreshold[mm.season] = s.threshold;
    if (s.seasonTotal !== undefined) state.seasonMeasure = s.seasonTotal ? "total" : "longest";
    renderClimateControls();
    updateChoropleth();
    return true;
  });
  for (const [key, on] of Object.entries(s.layers || {})) {
    step(`layers.${key}`, () => (snapshotToggleAvailable(key) ? setCheck(SNAPSHOT_TOGGLES[key].input, Boolean(on)) : false));
  }
  if (s.opacity && Object.keys(s.opacity).length) step("opacity", () => {
    state.opacity = { ...state.opacity, ...s.opacity };
    applyOpacity();
    renderOpacityControls();
    return true;
  });
  // the camera after the layers: a terrain or style change has had its say, then the saved view stands
  await mapSettled(8000);
  if (s.camera) step("camera", () => {
    const map = state.mapInstance;
    map.stop();
    map.jumpTo({ center: [s.camera!.lng, s.camera!.lat], zoom: s.camera!.zoom, bearing: s.camera!.bearing, pitch: s.camera!.pitch });
    return true;
  });
  const rendered = await mapSettled(8000);
  scheduleUrlSync();
  return { applied, skipped, rendered };
}

// --- 2026-12-25: visitors' own stories (storymaker.ts, story.ts) ----------------------------------------------------
// The story maker holds the full site in a frame, the player an embed; both are pages of this site, so they can call
// these two functions directly (a page of another site cannot reach into the frame).

/** What a story step keeps of the map as it is now; null while the map is still opening. */
function storyView(quick = false): any { // quick: without looking for the open basin, for the maker's twice a second
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map || !state.manifest || !state.viewReady) return null;
  const v = collectView(false);
  v.metric = v.metric || DEFAULT_METRIC;
  if (dots.auto && dots.mode) v.dots = dots.mode; // 2026-12-27: a step keeps the colours it was made with
  // which size of basin "auto" shows depends on the zoom, and the player's map may be smaller: keep the size seen here
  if (!v.level || v.level === "auto") v.level = activeLevelKey() || undefined;
  const box = map.getContainer();
  const layers = ["rivers", "riverTemperature", "lakes", "huc8"].filter((k) => snapshotToggleAvailable(k) && (getEl(SNAPSHOT_TOGGLES[k].input) as any).checked);
  return { view: encodeView(v), size: [box.clientWidth, box.clientHeight], basin: quick ? undefined : openBasinPoint(map) || undefined, layers,
    off: [...state.hiddenSpecies].map(String), map: state.dataset ? shortTitle(openMapTitle()) : "", taxon: state.selection ? state.selection.label : "",
    fish: state.selection && state.keyEntries.length ? String(state.keyEntries[0].name) : "" }; // a common name in the address has no scientific one
}

/** A place on screen inside the basin whose card is open (the outlined one), as near its middle as can be; null when no
 *  basin is open or it is out of view. */
function openBasinPoint(map: any): [number, number] | null {
  const lit = styleLayers(map).filter((l: any) => /^basin-sel-fill-/.test(l.id)).map((l: any) => l.id);
  if (!lit.length) return null;
  const { clientWidth: w, clientHeight: h } = map.getContainer();
  const hits: { x: number; y: number }[] = [];
  const step = Math.max(6, Math.round(Math.min(w, h) / 60));
  for (let y = step; y < h; y += step) for (let x = step; x < w; x += step) if (map.queryRenderedFeatures([x, y], { layers: lit }).length) hits.push({ x, y });
  if (!hits.length) return null;
  const mx = hits.reduce((a, p) => a + p.x, 0) / hits.length, my = hits.reduce((a, p) => a + p.y, 0) / hits.length;
  const best = hits.reduce((a, p) => ((p.x - mx) ** 2 + (p.y - my) ** 2 < (a.x - mx) ** 2 + (a.y - my) ** 2 ? p : a));
  const at = map.unproject([best.x, best.y]).wrap();
  return [Math.round(at.lng * 1e4) / 1e4, Math.round(at.lat * 1e4) / 1e4];
}

let storyRun = 0;
/** Shows a story step on this map. `move`: the map already shows another step of the same story, so everything its
 *  address says is set here and the map flies there; otherwise the address has done that. */
async function storyShow(s: { view: string; basin?: [number, number]; layers?: string[]; off?: string[] }, move: boolean): Promise<void> {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map || !state.manifest) return;
  const run = ++storyRun;
  const v = parseView(s.view, isoDate(new Date()));
  stopPlayback();
  (document.querySelector('.embed-details-head [data-ed="close"]') as HTMLElement | null)?.click();
  const layers = Object.fromEntries(["rivers", "riverTemperature", "lakes", "huc8"].filter(snapshotToggleAvailable).map((k) => [k, Boolean(s.layers?.includes(k))]));
  const look: ViewSnapshot = { schema: SNAPSHOT_SCHEMA, layers };
  if (move) {
    const hide = v.hide || [];
    Object.assign(look, { background: v.background || DEFAULT_BASEMAP, ...(v.date ? { date: v.date } : {}), hillshade: Boolean(v.hillshade), elevation: Boolean(v.elevation),
      terrain: v.terrain || 0, basins: !hide.includes("basins"), level: v.level || "auto", metric: v.metric || DEFAULT_METRIC, month: v.month ?? 0,
      monthScale: v.lockScale ? "lock" : v.monthScale || "auto", opacity: { ...defaultOpacity(), ...(v.opacity || {}) },
      layers: { ...layers, records: !hide.includes("records"), approved: !hide.includes("approved") } });
    const season = monthlyMetricById(look.metric!)?.season;
    if (season) { look.threshold = v.threshold ?? SEASON_DEFAULTS[season]; look.seasonTotal = Boolean(v.seasonTotal); }
    const span = (state.manifest as any).temporal_coverage;
    const years = v.years || [span && span.min_year > 0 ? span.min_year : 1900, span && span.max_year > 0 ? span.max_year : new Date().getFullYear()];
    if (state.minYear !== years[0] || state.maxYear !== years[1]) {
      [state.minYear, state.maxYear] = years;
      syncMapFiltersAndLayers();
    }
  }
  const off = new Set(s.off || []);
  const hidden = new Set<any>(state.keyEntries.map((k: any) => k.key).filter((k: any) => off.has(String(k))));
  if (hidden.size !== state.hiddenSpecies.size || [...hidden].some((k) => !state.hiddenSpecies.has(k))) {
    state.hiddenSpecies = hidden;
    syncMapFiltersAndLayers();
    renderSpeciesKey();
  }
  void restoreSnapshot(look); // its settings are in place when it returns; what it waits for is the camera, not given here
  if (move && v.camera) {
    const to = { center: [v.camera.lng, v.camera.lat], zoom: v.camera.zoom, bearing: v.camera.bearing, pitch: v.camera.pitch };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) map.jumpTo(to);
    else {
      const there = new Promise<void>((res) => { map.once("moveend", () => res()); setTimeout(res, 4000); });
      map.flyTo({ ...to, duration: 2200 });
      await there;
    }
  }
  if (s.basin) {
    await mapSettled(6000);
    if (run === storyRun) await openBasinAt(s.basin[0], s.basin[1]);
  }
}
if (typeof window !== "undefined") (window as any).basinmapStory = { view: storyView, show: storyShow };

/** The host bridge's commands for saved views. */
function hostCommands(): Record<string, any> {
  return {
    "basinmap:getViewState": {
      reply: "basinmap:viewState",
      run: () => afterOpeningView(() => {
        const snap = captureSnapshot();
        return snap ? { ok: true, state: snap } : { ok: false, error: { code: "not_ready", message: "the map has not loaded" } };
      }),
    },
    "basinmap:restoreViewState": {
      reply: "basinmap:viewStateRestored",
      cancelsFit: true,
      run: (data: any) => afterOpeningView(async () => {
        if (!state.usingMapLibre || !state.mapInstance || !state.manifest) return { ok: false, error: { code: "not_ready", message: "the map has not loaded" } };
        if (restoringView) return { ok: false, error: { code: "busy", message: "another restore is running" } };
        const parsed = parseSnapshot(data.state);
        if (!parsed.ok) return { ok: false, error: { code: parsed.code, message: parsed.message } };
        restoringView = true;
        try {
          const r = await restoreSnapshot(parsed.state);
          return { ok: true, applied: r.applied, skipped: r.skipped, ignored: parsed.ignored, rendered: r.rendered };
        } finally {
          restoringView = false;
        }
      }),
    },
    "basinmap:exportImage": { reply: "basinmap:imageExported", run: (data: any) => afterOpeningView(() => exportImageForHost(data)) },
  };
}

// --- 2026-12-21: a host's PNG of the embedded map (imageexport.ts; embed.html#image-export) -------------------------

/** 2026-12-24: the view of the whole map it opened on. The side panel opens after that and takes a third of the map's
 *  width: as long as nothing else has moved the map, the whole view is fitted again to the room that is left. */
let wholeView: { lng: number; lat: number; zoom: number } | null = null;
const viewOf = (map: any) => { const c = map.getCenter(); return { lng: c.lng, lat: c.lat, zoom: map.getZoom() }; };
function atWholeView(map: any): boolean {
  if (!wholeView) return false;
  const now = viewOf(map);
  return Math.abs(now.zoom - wholeView.zoom) < 0.01 && Math.abs(now.lng - wholeView.lng) < 0.5 && Math.abs(now.lat - wholeView.lat) < 0.5;
}
function showWholeMap(map: any): void {
  const box = wholeMapBox(true);
  if (!box) return;
  map.fitBounds(box, { padding: 36, duration: 0 });
  wholeView = viewOf(map);
}

/** 2026-12-21: a map created while its frame is hidden (display: none, as a host's closed panel) gets MapLibre's
 * 400 x 300 fallback canvas, and MapLibre does not resize it when the frame is shown: the map then drew in a corner
 * (found on staging). Resize whenever the container's size and the canvas's differ: on the container's own size
 * changes, on window resizes and when the page becomes visible. The camera stays as it is. */
function keepMapSized(map: any): void {
  const box: any = map.getContainer ? map.getContainer() : null;
  if (!box) return;
  const check = () => {
    const c = map.getCanvas();
    if (!c || !box.clientWidth || !box.clientHeight) return;
    if (c.clientWidth !== box.clientWidth || c.clientHeight !== box.clientHeight) {
      try { map.resize(); } catch (_err) { /* the map is being removed */ }
    }
  };
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => check()).observe(box);
  window.addEventListener("resize", check);
  document.addEventListener("visibilitychange", check);
}

/** Failed tiles (by source, with their HTTP status) and failed glyph requests, since the map started. */
const mapErrors = { tiles: new Map<string, Set<number | null>>(), glyphs: false };

function trackMapErrors(map: any): void {
  map.on("error", (e: any) => {
    if (isGlyphError(e)) { mapErrors.glyphs = true; return; }
    const id = e && typeof e.sourceId === "string" ? e.sourceId : "";
    if (!id) return;
    const status = e.error && typeof e.error.status === "number" ? e.error.status : null;
    if (!mapErrors.tiles.has(id)) mapErrors.tiles.set(id, new Set());
    mapErrors.tiles.get(id)!.add(status);
  });
}

/** Sources drawn on screen with a tile that failed for a reason other than "nothing here" (404). MapLibre keeps a
 * failed tile as "errored"; the source's recorded statuses tell a blocked tile from an empty one. */
function incompleteSources(map: any): string[] {
  const caches: any = map && map.style && map.style.sourceCaches ? map.style.sourceCaches : {};
  const out: string[] = [];
  for (const [id, sc] of Object.entries<any>(caches)) {
    if (!sc || sc.used === false) continue;
    const errored = Object.values<any>(sc._tiles || {}).some((t) => t && t.state === "errored");
    if (!errored) continue;
    const statuses = mapErrors.tiles.get(id);
    if (!statuses || [...statuses].some((st) => blockingStatus(st === null ? undefined : st))) out.push(id);
  }
  return out;
}

/** Does anything on screen need letters (host labels, place or ecoregion labels)? */
function textOnScreen(map: any): boolean {
  const style = map.getStyle ? map.getStyle() : null;
  return Boolean(style && (style.layers || []).some((l: any) => l.type === "symbol" && l.layout && l.layout["text-field"]
    && map.getLayoutProperty(l.id, "visibility") !== "none" && map.queryRenderedFeatures({ layers: [l.id] }).some((f: any) => f.properties && (f.properties.label || f.properties.name))));
}

let exportingImage = false;

/** The map as shown, composed like Export map (heading, legend, scale, credits), as PNG bytes for the host.
 * The camera, layers and selection are left as they were; the selection rings are hidden for the one frame copied. */
async function exportImageForHost(data: any): Promise<Record<string, any>> {
  const fail = (code: string, message: string) => ({ ok: false, error: { code, message } });
  const map = state.mapInstance;
  const manifest: any = state.manifest;
  if (!map || !manifest) return fail("not_ready", "The map has not loaded yet.");
  if (!state.usingMapLibre) return fail("unsupported_renderer", "This browser shows a simplified map that cannot be exported.");
  const parsed = parseExportRequest(data);
  if (!parsed.ok) return fail(parsed.code, parsed.message);
  if (exportingImage) return fail("busy", "Another image is being made.");
  const canvasEl = map.getCanvas();
  const cssW = canvasEl.clientWidth, cssH = canvasEl.clientHeight;
  if (!cssW || !cssH) return fail("not_visible", "The map is hidden, so there is nothing to export.");
  const baseRatio = typeof map.getPixelRatio === "function" ? map.getPixelRatio() : window.devicePixelRatio || 1;
  const ratio = Math.min(4, baseRatio * parsed.req.scale);
  if (!exportFits(cssW, cssH, 320, ratio).ok) return fail("too_large", `The picture would exceed ${EXPORT_MAX_SIDE} px a side or ${Math.round(EXPORT_MAX_PIXELS / 1e6)} million pixels. Use scale 1 or a smaller frame.`);
  exportingImage = true;
  const rings = selectionLayerIds(HOST_LAYER).filter((id) => map.getLayer(id));
  const ringVis = rings.map((id) => map.getLayoutProperty(id, "visibility"));
  const temps: HTMLCanvasElement[] = [];
  let resumePointSpread = () => {};
  try {
    resumePointSpread = suspendHostPointSpread(map);
    if (ratio !== baseRatio) map.setPixelRatio(ratio);
    if (!(await mapSettled(15000))) return fail("capture_timeout", "The map did not finish drawing in time. Try again, or turn off 3D terrain.");
    const broken = incompleteSources(map);
    if (broken.length) return fail("imagery_unavailable", "Some map tiles could not be loaded, so the picture would be incomplete. Try another background map.");
    if (mapErrors.glyphs && textOnScreen(map)) return fail("fonts_unavailable", "The map's lettering could not be loaded, so labels would be missing.");
    rings.forEach((id) => map.setLayoutProperty(id, "visibility", "none"));
    let mapCanvas: HTMLCanvasElement;
    try {
      mapCanvas = await Promise.race([captureMapCanvas(map), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 10000))]);
    } catch (_err) {
      return fail("capture_timeout", "The map did not finish drawing in time. Try again, or turn off 3D terrain.");
    } finally {
      rings.forEach((id, i) => map.setLayoutProperty(id, "visibility", ringVis[i] || "visible"));
    }
    temps.push(mapCanvas);
    const out = composeExport(mapCanvas, mapCanvas.width / cssW, parsed.req.title, true, manifest);
    temps.push(out);
    if (out.width > EXPORT_MAX_SIDE || out.height > EXPORT_MAX_SIDE || out.width * out.height > EXPORT_MAX_PIXELS) {
      return fail("too_large", `The picture would exceed ${EXPORT_MAX_SIDE} px a side or ${Math.round(EXPORT_MAX_PIXELS / 1e6)} million pixels. Use scale 1 or a smaller frame.`);
    }
    const blob: Blob | null = await new Promise((res) => out.toBlob((b) => res(b), "image/png"));
    if (!blob) return fail("encode_failed", "The browser could not make the PNG.");
    const bytes = await blob.arrayBuffer();
    return { ok: true, mime: "image/png", width: out.width, height: out.height, scale: parsed.req.scale, data: bytes, __transfer: [bytes] };
  } catch (_err) {
    return fail("failed", "The map could not be exported.");
  } finally {
    if (ratio !== baseRatio) map.setPixelRatio(baseRatio);
    resumePointSpread();
    for (const c of temps) { c.width = 0; c.height = 0; } // free the canvases' memory now
    exportingImage = false;
  }
}

/** 2026-12-20: in an embed the basin legend and the dot key are one card at the bottom right; a pill folds it away
 * (folded at first on small frames and in compact embeds). Opening Layers or the colour picker hides it meanwhile. */
function setupEmbedHudFold(): void {
  const hud = document.querySelector(".map-overlay-hud");
  if (!hud || getEl("hud-fold")) return;
  const pill = document.createElement("button");
  pill.type = "button";
  pill.id = "hud-fold";
  pill.className = "hud-box hud-fold";
  const hide = document.createElement("button");
  hide.type = "button";
  hide.id = "hud-unfold";
  hide.className = "hud-hide";
  hide.textContent = "Hide ▾";
  hide.setAttribute("aria-label", "Fold the legend away");
  hud.appendChild(hide);
  hud.appendChild(pill);
  const set = (folded: boolean) => {
    document.body.classList.toggle("embed-hud-folded", folded);
    pill.textContent = "Legend ▴";
    pill.setAttribute("aria-expanded", String(!folded));
  };
  const small = () => embedCompact || window.innerWidth < 480 || window.innerHeight < 400;
  let chosen = false; // the visitor's own fold or unfold wins over the frame's size
  set(small());
  // 2026-12-21: a frame loaded hidden has no size yet: decide again when it first gets one (it was always folded)
  if (!window.innerWidth || !window.innerHeight) {
    const firstSize = () => {
      if (!window.innerWidth || !window.innerHeight) return;
      window.removeEventListener("resize", firstSize);
      if (!chosen) set(small());
    };
    window.addEventListener("resize", firstSize);
  }
  pill.addEventListener("click", () => { chosen = true; set(false); });
  hide.addEventListener("click", () => { chosen = true; set(true); });
}

function setupEmbed(): void {
  embedMode = true;
  // 2026-12-13: an embed without m= opens on annual air temperature when it shows a species or group, a caption, a place
  // or the Layers button (the climate where the fish live, readable at a glance), otherwise on outlines (the dots are
  // the story). Was: records per basin (LEGACY_METRIC). A release without climate layers falls back to outlines.
  const ep = new URLSearchParams(location.search);
  if (!ep.get("m")) {
    // 2026-12-14: under first records by year (sp=) or a downstream trace (rk=) the basins are outlines, so the trace
    // or the years are the colouring (temperature underneath read as the story's layer)
    const traced = ep.has("sp") || ep.has("rk");
    const focused = !traced && (["taxon", "species", "caption", "lat"].some((k) => ep.has(k)) || hasLayerControls(location.search));
    state.selectedMetric = focused ? EMBED_CLIMATE_METRIC : "none";
    embedClimateDefault = focused;
  }
  document.body.classList.add("embed");
  readStatusOrigin();
  revealEmbedWhenDrawn();
  // 2026-12-13: compact embed (embed=1&compact=1) for a narrow side panel: the map, its dot key, the full-map link and the credit
  embedCompact = isCompactEmbed(location.search);
  embedCaptionText = embedCaption(location.search); // 2026-12-13: a club's caption leads the top bar
  {
    const tv = parseView(location.search, "");
    embedTourAt = tv.tourAt || null;
    embedTourText = tv.tourText || "";
  }
  if (embedCaptionText) document.body.classList.add("embed-captioned");
  // 2026-12-13: preview=1, for the link-preview pictures (scripts/make_previews.py): no buttons, just the map and its credits
  if (new URLSearchParams(location.search).get("preview") === "1") document.body.classList.add("embed-preview");
  // 2026-12-13: the dot key shows in every embed; on narrow frames it starts folded unless the visitor has chosen
  try { if (window.innerWidth < 560 && localStorage.getItem("bm.mapKeyFolded") === null) mapKeyFolded = true; } catch (_err) { mapKeyFolded = window.innerWidth < 560; }
  if (embedCompact) document.body.classList.add("embed-compact");
  if (isInOverlay(location.search)) document.body.classList.add("embed-in-overlay"); // 2026-12-18: already the host's large map
  listenToHost();
  setupEmbedHudFold(); // 2026-12-20: one legend card, foldable to a pill
  overlayParent = overlayParentOrigin(new URLSearchParams(location.search).get("overlayParent"));
  if (overlayParent) refreshHostOverlayColours = bindHostOverlay(overlayParent,
    // 2026-12-23: not before the opening view is set: points fitted during the start were left again for the address's place
    () => state.usingMapLibre && state.viewReady ? state.mapInstance : null, hostRecordBounds, hostLocalityColour,
    { labelFont: LETTER_FONT, grace: dotGrace, nearest: () => nearestFor(state.selection), commands: hostCommands(), capabilities: HOST_EXTRA_CAPABILITIES, instanceId: INSTANCE_ID }); // 2026-12-21: letter labels; the click grace the dots use; saved views
  replayEarlyMessages();
  const viewport = document.querySelector(".map-viewport");
  if (viewport && !getEl("embed-bar")) {
    const bar = document.createElement("div");
    bar.id = "embed-bar";
    bar.className = "embed-bar";
    bar.innerHTML = `<strong id="embed-title">basinmap.org</strong><a id="embed-doi" class="hidden" target="_blank" rel="noopener noreferrer"></a><span id="embed-also"></span>`
      + `<a id="embed-open" href="${escapeHtml(onSite(fullMapUrl(window.location.href)))}" target="_blank" rel="noopener"></a>`;
    viewport.appendChild(bar);
    syncOpenFullLabel();
    getEl("embed-open")?.addEventListener("click", (e: any) => { // 2026-12-18: the host shows the full map on its page
      if (!hostOpensFull) return;
      e.preventDefault();
      postToHost({ type: "basinmap:openFull", version: EMBED_API_VERSION, url: (e.currentTarget as HTMLAnchorElement).href });
    });
    window.addEventListener("resize", () => fitEmbedBar());
    addTourButton(bar); // 2026-12-13: ▶ Tour in every embed
    addCiteButton(bar); // 2026-12-13: Cite in every embed
    embedLayers = hasLayerControls(location.search); // 2026-12-13
    if (embedLayers) {
      document.body.classList.add("embed-layer-controls");
      setupEmbedLayers(bar);
    }
    if (bar.querySelector("button")) {
      const more = document.createElement("button");
      more.type = "button";
      more.id = "embed-more";
      more.className = "embed-layers-btn embed-tour-btn";
      more.textContent = "⋯";
      more.setAttribute("aria-label", "More: tour, citation, layers");
      more.setAttribute("aria-expanded", "false");
      more.addEventListener("click", () => { more.setAttribute("aria-expanded", String(more.getAttribute("aria-expanded") !== "true")); fitEmbedBar(); });
      bar.appendChild(more);
    }
    requestAnimationFrame(() => fitEmbedBar());
  }
  const inspector = document.querySelector(".inspector");
  if (inspector && !inspector.querySelector(".embed-close")) {
    // 2026-12-13: a header that stays at the top while the details scroll: Hide (fold to the header) and Close.
    const head = document.createElement("div");
    head.className = "embed-close embed-details-head";
    head.innerHTML = `<strong>${detailsHeading("")}</strong><span class="embed-details-btns">`
      + `<button type="button" class="btn btn-small btn-ghost" data-ed="fold" aria-expanded="true">Hide ▾</button>`
      + `<button type="button" class="btn btn-small btn-ghost" data-ed="close" aria-label="Close the details panel">Close ✕</button></span>`;
    head.querySelector('[data-ed="close"]')?.addEventListener("click", () => document.body.classList.remove("embed-details", "embed-details-min"));
    const fold = head.querySelector('[data-ed="fold"]') as HTMLElement | null;
    fold?.addEventListener("click", () => {
      const min = document.body.classList.toggle("embed-details-min");
      fold.textContent = min ? "Show ▴" : "Hide ▾";
      fold.setAttribute("aria-expanded", String(!min));
      if (!min) inspector.scrollTop = 0;
    });
    inspector.insertBefore(head, inspector.firstChild);
    // The details panel opens over the map whenever a basin or a record is shown in it.
    const watch = new MutationObserver((records) => {
      // 2026-12-21: the title names what was shown last, a basin or a record
      const last = records[records.length - 1]?.target as HTMLElement | undefined;
      const where = last && (last.id === "basin-scalars" || last.closest?.("#basin-scalars")) ? "basin" : last && (last.id === "occurrence-details" || last.closest?.("#occurrence-details")) ? "record" : "";
      if (where) syncDetailsHeading(where);
      // on a phone the sheet opens by itself after a tap; while it stays closed (a story opened the basin) the key stays
      const shut = document.body.classList.contains("sheet") && (inspector as HTMLElement).dataset.sheet === "closed";
      if (state.viewReady && !embedCompact && !shut) {
        document.body.classList.add("embed-details"); // compact: no details panel
        if (document.body.classList.contains("embed-details-min")) (head.querySelector('[data-ed="fold"]') as HTMLElement | null)?.click(); // new details: unfold
      }
    });
    for (const id of ["basin-scalars", "occurrence-details"]) {
      const el = getEl(id);
      if (el) watch.observe(el, { childList: true, subtree: true });
    }
    // 2026-12-14: while the details panel is open beside it, the dot key folds to its title (the panel lists the same
    // species); it unfolds when the panel closes. Not saved as the visitor's choice; + unfolds it at once.
    // 2026-12-15: only while the panel shows its species key: over a basin or a record it explains no dot colours
    // (stories with dots by genus or family lost their key)
    let detailsOpen = false;
    const keyCard = getEl("species-key-card");
    const refold = () => {
      const open = document.body.classList.contains("embed-details") && !document.body.classList.contains("embed-details-min")
        && Boolean(keyCard && !keyCard.classList.contains("hidden"));
      if (open === detailsOpen) return;
      detailsOpen = open;
      mapKeyAutoFolded = open;
      renderMapKey();
    };
    const mo = new MutationObserver(refold);
    mo.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    if (keyCard) mo.observe(keyCard, { attributes: true, attributeFilter: ["class"] });
  }
}

/**
 * 2026-12-14: on narrow screens the details panel (.inspector) is a bottom sheet over the map: peek, half or full,
 * moved by dragging its handle, closed with Close. On wide screens nothing changes. Works on the full site and in
 * embeds (whose Details header it reuses).
 */
/**
 * 2026-12-14 (mobile review 3): the embed bar must not run under the zoom buttons. When its buttons still do not fit
 * (a phone with a species page link), the species page link goes (the details panel and the dot key link to it too).
 */
function fitEmbedBar(): void {
  const bar = getEl("embed-bar");
  if (!bar) return;
  // 2026-12-31: too narrow for all of it (320 px): Tour, Cite and Layers go behind "⋯", and the ways out (the species page, the
  // full map) stay. The species page goes last, only where even the two do not fit.
  const over = () => { const last = bar.lastElementChild as HTMLElement | null; return bar.scrollWidth > bar.clientWidth || Boolean(last && last.getBoundingClientRect().right > bar.getBoundingClientRect().right - 5); };
  const more = getEl("embed-more") as HTMLButtonElement | null, open = more?.getAttribute("aria-expanded") === "true";
  bar.classList.remove("eb-more", "eb-open", "eb-tight");
  if (more && over()) bar.classList.add("eb-more");
  if (over()) bar.classList.add("eb-tight");
  if (open && bar.classList.contains("eb-more")) bar.classList.add("eb-open");
  else more?.setAttribute("aria-expanded", "false");
  // 2026-12-19: what sits at the top of the frame (place bar, Layers panel, tour caption) starts below the bar
  document.body.style.setProperty("--embed-bar-bottom", `${Math.ceil(bar.offsetTop + bar.offsetHeight)}px`);
}

/** A tour is on screen (its caption is showing). */
function demoRunning(): boolean {
  const el = getEl("demo-caption");
  return Boolean(el && el.offsetParent !== null && !el.classList.contains("hidden"));
}

let raiseDetails: () => void = () => undefined; // phones: the details sheet up to half, for the Tools menu

function setupDetailsSheet(): void {
  const inspector = document.querySelector(".inspector") as HTMLElement | null;
  if (!inspector || embedCompact) return;
  const mq = window.matchMedia(`(max-width: ${SHEET_MAX_WIDTH}px)`);
  let state_: SheetState = "closed";
  const set = (s: SheetState) => {
    state_ = s;
    inspector.dataset.sheet = s;
    inspector.style.height = "";
    if (s === "closed") inspector.classList.remove("species-asked");
    if (s === "closed") document.body.classList.remove("embed-details", "embed-details-min");
    else if (embedMode) document.body.classList.add("embed-details");
    if (s !== "full") inspector.scrollTop = 0;
  };
  // the handle and, on the full site, a header with Close (embeds already have one)
  let head = inspector.querySelector(".embed-details-head") as HTMLElement | null;
  if (!head) {
    head = document.createElement("div");
    head.className = "sheet-head";
    head.innerHTML = `<strong>${detailsHeading("")}</strong><button type="button" class="btn btn-small btn-ghost" data-sheet-close aria-label="Close the details">Close ✕</button>`;
    head.querySelector("[data-sheet-close]")?.addEventListener("click", () => set("closed"));
    inspector.insertBefore(head, inspector.firstChild);
  } else {
    head.querySelector('[data-ed="close"]')?.addEventListener("click", () => { if (mq.matches) set("closed"); });
  }
  const handle = document.createElement("div");
  handle.className = "sheet-handle";
  handle.setAttribute("role", "button");
  handle.setAttribute("tabindex", "0");
  handle.setAttribute("aria-label", "Drag or tap to resize the details");
  head.insertBefore(handle, head.firstChild);
  const apply = () => {
    document.body.classList.toggle("sheet", mq.matches);
    if (!mq.matches) { inspector.style.height = ""; delete inspector.dataset.sheet; }
    else set(state_);
  };
  mq.addEventListener("change", apply);
  apply();
  raiseDetails = () => { inspector.classList.add("species-asked"); if (mq.matches && state_ !== "full") set("half"); };
  // drag from the header (not its buttons)
  let startY = 0;
  let startH = 0;
  let dragging = false;
  let moved = false;
  head.addEventListener("pointerdown", (e: PointerEvent) => {
    if (!mq.matches || (e.target as HTMLElement).closest("button")) return;
    dragging = true; moved = false;
    startY = e.clientY;
    startH = inspector.getBoundingClientRect().height;
    head!.setPointerCapture(e.pointerId);
    inspector.classList.add("sheet-dragging");
  });
  head.addEventListener("pointermove", (e: PointerEvent) => {
    if (!dragging) return;
    const dy = e.clientY - startY;
    if (Math.abs(dy) > 4) moved = true;
    inspector.style.height = `${Math.max(48, Math.min(window.innerHeight - 40, startH - dy))}px`;
  });
  const end = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    inspector.classList.remove("sheet-dragging");
    try { head!.releasePointerCapture(e.pointerId); } catch (_err) { /* already released */ }
    set(moved ? snapSheet(inspector.getBoundingClientRect().height, window.innerHeight) : tapSheet(state_));
  };
  head.addEventListener("pointerup", end);
  head.addEventListener("pointercancel", end);
  handle.addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); set(tapSheet(state_)); }
  });
  // new details (a basin or a record) bring the sheet up to its peek, once the reader has touched the map (not for
  // the basin a link or the start-up opens by itself)
  let touched = false;
  document.querySelector(".map-viewport")?.addEventListener("pointerdown", (e: any) => {
    if (!inspector.contains(e.target)) touched = true;
  }, true);
  const watch = new MutationObserver(() => {
    if (mq.matches && state.viewReady && (touched || basinAsked || demoRunning())) set(raiseSheet && state_ !== "full" ? "half" : sheetOnNewDetails(state_));
    raiseSheet = false;
  });
  for (const id of ["basin-scalars", "occurrence-details"]) {
    const el = getEl(id);
    if (el) watch.observe(el, { childList: true, subtree: true });
  }
  const hs = sheetHeights(window.innerHeight);
  document.documentElement.style.setProperty("--sheet-peek", `${hs.peek}px`);
}

/** Send a message to the page holding an embedded map (Stage 19: custom sites can react to the map). */
function postToHost(msg: any): void {
  try {
    if (window.parent && window.parent !== window) window.parent.postMessage(msg, "*"); // public map data only
  } catch (_err) {
    // A host that refuses messages just misses them.
  }
}

/** The origin named to hear mapReady and mapUnavailable; null when there is none. Read as the embed starts: the address
 *  is rewritten once the map is there, without the host's parameters. */
let statusOrigin: string | null = null;
function readStatusOrigin(): void {
  if (window.parent === window) return;
  const q = new URLSearchParams(location.search);
  statusOrigin = overlayParentOrigin(q.get("statusParent")) || overlayParentOrigin(q.get("overlayParent")); // 2026-12-24: either names the host
}

let saidReady = false;
/** basinmap:ready, once: the frame takes messages, and says what it supports. */
function sayReady(): void {
  if (saidReady) return;
  saidReady = true;
  const m: any = state.manifest;
  postToHost({ type: "basinmap:ready", version: EMBED_API_VERSION, instanceId: INSTANCE_ID, build: BUILD_ID, dataset: state.dataset ? state.dataset.id : "default",
    release: m ? m.current_version : "", hostOverlay: Boolean(overlayParent && state.usingMapLibre),
    ...(overlayParent && state.usingMapLibre ? { overlay: { ...OVERLAY_CAPABILITIES, ...HOST_EXTRA_CAPABILITIES } } : {}), // 2026-12-21: styles, selection, click precedence, saved views
    hostTaxonMatched: viewTaxonMatched(state.initialView), doi: m && m.provenance ? m.provenance.gbif_doi : "" });
}

/** 2026-12-24: the view cannot be set in a frame out of sight, but the frame can take messages. Hosts that hear nothing
 *  for 30 seconds replace the map with their own, so ready does not wait for the reader. Returns the end of the watch. */
function sayReadyOutOfSight(): () => void {
  const clock = startVisibleClock();
  let seen = -1;
  let still = 0;
  const stop = () => { clearInterval(timer); clock.stop(); };
  const timer = setInterval(() => {
    still = clock.elapsed() === seen ? still + 1 : 0;
    seen = clock.elapsed();
    if (still < OUT_OF_SIGHT_LOOKS) return;
    stop();
    sayReady();
  }, 250);
  return stop;
}

/** What a host asks for between a ready said out of sight and the opening view waits for that view; else it is done at once. */
let openingViewSet: () => void = () => undefined;
const openingViewDone: Promise<void> = new Promise((res) => { openingViewSet = res; });
function afterOpeningView<T>(run: () => T): T | Promise<Awaited<T>> {
  return saidReady && !state.viewReady ? (openingViewDone.then(run) as Promise<Awaited<T>>) : run();
}

let saidUnavailable = false;
function reportMapStatus(type: "basinmap:mapReady" | "basinmap:mapUnavailable", basinCount: number): void {
  if (!statusOrigin || (type === "basinmap:mapUnavailable" && saidUnavailable)) return;
  if (type === "basinmap:mapUnavailable") saidUnavailable = true; // the start-up and the time limit may both find it
  window.parent.postMessage({ type, version: EMBED_API_VERSION, instanceId: INSTANCE_ID, dataset: state.dataset?.id || "default", basinCount }, statusOrigin);
}

/** The embed handshake may precede the vector tiles. Report the first rendered basin to the host. */
function monitorInitialEmbedMap(): void {
  if (!statusOrigin) return;
  const map = state.mapInstance;
  if (!map || !state.usingMapLibre) {
    reportMapStatus("basinmap:mapUnavailable", 0);
    return;
  }
  // Visible basin tiles can render while unrelated background tiles are still loading. Looked for every 150 ms on screen
  // until found, not at each picture: 2026-12-24, a map that stopped drawing within 150 ms of the last look (one seen
  // again after its tiles had come out of sight) never said mapReady.
  const clock = startVisibleClock();
  let pictures = 0;
  let lookedAt = -1;
  const onRender = () => { pictures++; };
  const stop = () => { clearInterval(timer); clock.stop(); map.off("render", onRender); };
  const check = () => {
    // The parent owns the timeout and can always show its local map. Time out of sight does not count (visibletime.ts).
    if (clock.elapsed() > MAP_READY_LIMIT_MS) { stop(); return; }
    if (!pictures || clock.elapsed() === lookedAt) return; // nothing drawn yet, or out of sight since the last look
    lookedAt = clock.elapsed();
    let count = 0;
    try {
      const ids = basinLayersShown(map);
      if (ids.length) count = map.queryRenderedFeatures({ layers: ids }).length;
    } catch (_) {
      return;
    }
    if (!count) return;
    stop();
    reportMapStatus("basinmap:mapReady", count);
  };
  const timer = setInterval(check, 150);
  map.on("render", onRender);
}

let lastViewMessage = "";
let lastFullscreenChange = 0; // 2026-12-14

/** 2026-12-23: what the page sent before the app was here (index.html keeps it): given to the same listeners, which check
 *  where it came from as always. A host that sends its points three times and stops had lost them on a slow start. */
function replayEarlyMessages(): void {
  const early: MessageEvent[] = (window as any).bmEarly || [];
  (window as any).bmEarly = null;
  for (const e of early) window.dispatchEvent(new MessageEvent("message", { data: e.data, origin: e.origin, source: e.source }));
}

function listenToHost(): void {
  window.addEventListener("message", (e: any) => {
    if (!window.parent || e.source !== window.parent) return; // only the page that holds the frame
    // 2026-12-14: the page holding the frame stops the tour (the Stories page, when the story scrolls out of view)
    // 2026-12-14: the holding page filled the screen with the frame, or put it back (fullscreen.ts)
    if (e.data && typeof e.data === "object" && e.data.type === "basinmap:fullscreen-state") {
      hostFullscreen = Boolean(e.data.on);
      lastFullscreenChange = Date.now();
      hostAnswered = true;
      syncFullscreenButton();
      return;
    }
    if (hostSaysInOverlay(e.data)) document.body.classList.add("embed-in-overlay"); // 2026-12-18: no Open full map link
    if (e.data && typeof e.data === "object" && e.data.type === "basinmap:host") drawnAgain();
    if (hostOffersReports(e.data)) { hostOpensReports = true; renderMapKey(); } // 2026-12-18: species and basin pages in the host's overlay (2026-12-19: the key gains genus ↗)
    if (hostOffersFullMap(e.data)) { hostOpensFull = true; syncOpenFullLabel(); return; } // 2026-12-18
    if (e.data && typeof e.data === "object" && e.data.type === "basinmap:host") return;
    if (e.data && typeof e.data === "object" && e.data.type === "basinmap:stop-tour") {
      // 2026-12-14: not while full screen or just after it changed (the frame leaves the page's layout then)
      if (document.fullscreenElement || (document as any).webkitFullscreenElement || hostFullscreen || Date.now() - lastFullscreenChange < 4000) return;
      if (demoRunning() && !getEl("demo-caption")?.querySelector('[data-demo="replay"]')) { stopPlayback(); stopDemo("Demo stopped: the map is yours."); }
      return;
    }
    const cmd = parseEmbedCommand(e.data);
    if (!cmd) return;
    void afterOpeningView(() => {
      const map = state.mapInstance;
      if (map && state.usingMapLibre) map.jumpTo({ center: [cmd.lng, cmd.lat], ...(cmd.zoom !== null ? { zoom: cmd.zoom } : {}) });
    });
  });
}

function updateEmbedBar(): void {
  if (!embedMode) return;
  const mapNow = state.mapInstance;
  if (mapNow && state.usingMapLibre) {
    const c = mapNow.getCenter();
    const msg = { type: "basinmap:view", version: EMBED_API_VERSION, lng: Math.round(c.lng * 1e4) / 1e4,
      lat: Math.round(c.lat * 1e4) / 1e4, zoom: Math.round(mapNow.getZoom() * 100) / 100 };
    const key = JSON.stringify(msg);
    if (key !== lastViewMessage) {
      lastViewMessage = key;
      postToHost(msg);
    }
  }
  const m: any = state.manifest;
  const title = getEl("embed-title");
  // 2026-12-12: the place shown alone, and each overlaid map with its own DOI (every map in view is credited)
  if (title) {
    const selCommon = state.selection ? genusCommonName(state.selection.label) : "";
    const selLabel = state.selection ? `${state.selection.label}${selCommon ? ` (${selCommon})` : ""}` : "";
    const place = state.placeFilter ? { name: countriesTitle(state.placeFilter.codes.map((c) => placeInSentence(placeName(c))), 3), mode: state.placeFilter.mode } : null;
    const mapTitle = openMapTitle();
    const what = embedTitleText(mapTitle, selLabel, place);
    // 2026-12-13: a caption leads; the map's own title follows (alone in compact frames)
    if (embedCaptionText) {
      // 2026-12-13: one line: the caption, then the species or group shown (else the map); the full title on hover
      const short = state.selection ? embedTitleText("", selLabel, place) : what;
      title.innerHTML = embedCompact ? escapeHtml(embedCaptionText) : `${escapeHtml(embedCaptionText)} <span class="embed-title-sub">· ${escapeHtml(short)}</span>`;
      title.setAttribute("title", what);
    } else { title.textContent = what; title.setAttribute("title", what); } // 2026-12-14: one line, cut short; in full on hover
    // 2026-12-14: a map of one species links to its species page
    const one = state.selection && state.selection.kind === "species" && state.keyEntries.length === 1 ? state.keyEntries[0] : null;
    let sp = getEl("embed-sp-page");
    if (one && !embedCompact) {
      if (!sp) { sp = document.createElement("span"); sp.id = "embed-sp-page"; title.insertAdjacentElement("afterend", sp); }
      sp.innerHTML = speciesPageLinkHtml(one.key, '<span class="eb-long">Species page</span><span class="eb-short">Species</span> ↗', "embed-sp-link");
    } else if (sp) sp.remove();
    fitEmbedBar();
  }
  const also = getEl("embed-also");
  const ovCount = state.overlaySel.filter((id) => state.overlays.get(id)).length;
  if (also && ovCount >= 2) {
    // 2026-12-14: two or more other maps: a count in the bar (names on hover; titles and DOIs under Cite), so the
    // map's own title stays readable
    const names = state.overlaySel.map((id) => state.overlays.get(id)).filter(Boolean).map((ov: any) => ov.title).join(", ");
    also.innerHTML = ` + <button type="button" class="link-btn embed-also-more" title="${escapeHtml(names)}">${ovCount} more maps</button>`;
    also.querySelector(".embed-also-more")?.addEventListener("click", () => {
      const cite = getEl("embed-cite-btn");
      if (cite && getEl("embed-cite")?.classList.contains("hidden")) cite.click();
    });
  } else if (also) {
    also.innerHTML = state.overlaySel.map((id) => state.overlays.get(id)).filter(Boolean).map((ov: any) =>
      ` + ${overlaySwatch(ov.colour, escapeHtml)}${escapeHtml(ov.title)}${ov.doi
        ? ` <a href="https://doi.org/${escapeHtml(ov.doi)}" target="_blank" rel="noopener noreferrer">DOI ${escapeHtml(ov.doi)}</a>` : ""}`).join("");
  }
  const doi = getEl("embed-doi");
  const d = m && m.provenance ? m.provenance.gbif_doi : "";
  if (doi && d) {
    doi.textContent = embedCompact ? "Data: GBIF.org" : `GBIF.org DOI ${d}`;
    doi.setAttribute("title", `GBIF.org occurrence download, DOI ${d}`);
    doi.setAttribute("href", `https://doi.org/${d}`);
    if (onOpeningView()) {
      if (!embedCompact) doi.textContent = "GBIF.org downloads of every map";
      doi.setAttribute("title", "Each map has its own GBIF.org occurrence download, with a DOI");
      doi.setAttribute("href", "https://basinmap.org/?report=maps");
    }
    doi.classList.remove("hidden");
  }
  const open = getEl("embed-open");
  if (open) open.setAttribute("href", fullMapUrl(viewLink(!getEl("report-drawer")?.classList.contains("hidden"))));
  syncOpenFullLabel();
}

/** 2026-12-18: "Open full map" when the host page shows it, else "Open map on basinmap.org ↗" (a new tab). */
let hostOpensFull = false;
function syncOpenFullLabel(): void {
  const open = getEl("embed-open");
  if (!open) return;
  const [long, short] = openFullLabels(hostOpensFull, new URL(siteHome()).host);
  open.innerHTML = embedCompact ? escapeHtml(long) : `<span class="eb-long">${escapeHtml(long)}</span><span class="eb-short">${escapeHtml(short)}</span>`;
  if (hostOpensFull) { open.removeAttribute("target"); open.setAttribute("title", "Open the full map on this page"); }
  else { open.setAttribute("target", "_blank"); open.setAttribute("title", `Opens ${new URL(siteHome()).host} in a new tab`); }
  fitEmbedBar();
}

function shareTitle(): string {
  const ds = openMapTitle();
  return state.selection ? `${state.selection.label}: ${ds}` : ds;
}

let sharePlatform = "html";

function refreshEmbedCode(): void {
  // an embed states its colouring: embeds without one are taken as made before outlines were the default
  const tourMode = String((getEl("share-embed-tour") as any)?.value || "button"); // 2026-12-13: guided tour
  const sel: any = state.selection;
  const tourGroup = sel && ["family", "genus", "species"].includes(sel.kind) ? `${sel.kind}:${sel.label}` : "1";
  const link = withDemo(withCaption(withLayerControls(withAutoDots(withMetric(String(getEl("share-link")?.value || ""))), Boolean((getEl("share-embed-controls") as any)?.checked)),
    String((getEl("share-embed-caption") as any)?.value || "")), tourMode === "auto" ? tourGroup : tourMode === "off" ? "0" : ""); // 2026-12-13: caption, tour
  const height = getEl("share-embed-height")?.value || EMBED_DEFAULT_HEIGHT;
  const layoutEl: any = document.querySelector('input[name="share-layout"]:checked');
  const layout = layoutEl ? layoutEl.value : "responsive";
  const m: any = state.manifest;
  const doi = m && m.provenance ? m.provenance.gbif_doi : "";
  const code = getEl("share-embed-code");
  const label = getEl("share-code-label");
  const help = getEl("share-platform-help");
  getEl("share-height-row")?.classList.toggle("hidden", layout !== "fixed" || sharePlatform === "site");
  getEl("share-layout-row")?.classList.remove("hidden"); // 2026-12-13: shown for site builders too (compact changes the address)
  document.querySelectorAll("[data-platform]").forEach((b: any) => b.setAttribute("aria-pressed", String(b.getAttribute("data-platform") === sharePlatform)));
  if (code && link) {
    if (sharePlatform === "wordpress") code.value = wordpressShortcode(link, shareTitle(), layout, height);
    else if (sharePlatform === "phpbb") code.value = phpbbViewCode(link); // 2026-12-19
    else if (sharePlatform === "site") code.value = layout === "compact" ? compactEmbedUrl(link) : embedUrl(link);
    else code.value = embedCode(link, shareTitle(), layout, height, doi);
  }
  if (label) label.textContent = sharePlatform === "phpbb" ? "BBCode to paste into a post" : sharePlatform === "wordpress" ? "Shortcode for the basinmap.org plugin"
    : sharePlatform === "site" ? "Address to paste into the site builder" : "Code to paste into the page";
  if (help) {
    help.innerHTML = sharePlatform === "phpbb" ? phpbbHelpHtml() : sharePlatform === "wordpress"
      ? 'Install the <a href="/downloads/basinmap-embed.zip">basinmap.org plugin</a> (Plugins → Add New → Upload), then paste the shortcode, or add the <em>basinmap.org map</em> block and paste the link. Administrators can also paste the HTML code into a Custom HTML block.'
      : sharePlatform === "site"
        ? '<strong>Wix:</strong> Add → Embed code → Embed a site, then paste the address. <strong>Google Sites:</strong> Insert → Embed → By URL, then choose Whole page. <strong>Squarespace:</strong> use the HTML code in a Code block (Business plan or higher).'
        : 'For any site that accepts HTML: a custom page, Drupal, Ghost, or WordPress (Custom HTML block). See <strong>Map embed resources</strong> for examples.';
  }
  const preview = getEl("share-embed-preview");
  if (preview && link) preview.setAttribute("href", embedUrl(link));
}

/** 2026-12-19: the phpBB tab's help: a quick name code for the species or genus shown, and the administrator's one-time setup. */
function phpbbHelpHtml(): string {
  const sel: any = state.selection;
  const quick = sel && (sel.kind === "species" || sel.kind === "genus") ? phpbbNameCode(String(sel.label || "")) : "";
  const defs = PHPBB_BBCODES.map((b) => `<p><strong>BBCode usage:</strong></p><pre>${escapeHtml(b.usage)}</pre><p><strong>HTML replacement:</strong></p><pre>${escapeHtml(b.html)}</pre><p><strong>Help line:</strong> ${escapeHtml(b.help)}</p>`).join("<hr>");
  return `${quick ? `Quicker, for the ${escapeHtml(sel.kind)} alone: <code>${escapeHtml(quick)}</code>. ` : ""}A board administrator adds two BBCodes once: <em>ACP → Posting → BBCodes → Add a new BBCode</em>, tick <em>Display on posting page</em>. Both keep the map on basinmap.org whatever members type.`
    + `<details class="phpbb-setup"><summary>BBCodes for the administrator</summary>${defs}</details>`;
}

function openShareModal(): void {
  const modal = getEl("share-modal");
  if (!modal) return;
  const link = viewLink(Boolean(state.report) && !getEl("report-drawer")?.classList.contains("hidden"));
  try {
    window.history.replaceState(window.history.state, "", link);
  } catch (_err) {
    // Some embedded contexts refuse history changes; the link field still has it.
  }
  const input = getEl("share-link");
  if (input) input.value = link;
  const sel = getEl("share-embed-height");
  if (sel && !sel.options.length) {
    sel.innerHTML = EMBED_HEIGHTS.map((h) => `<option value="${h}" ${h === EMBED_DEFAULT_HEIGHT ? "selected" : ""}>${h} px</option>`).join("");
  }
  refreshEmbedCode();
  const status = getEl("share-status");
  if (status) status.textContent = "";
  modal.classList.remove("hidden");
  if (input) {
    input.focus();
    input.select();
  }
}

function closeShareModal(): void {
  getEl("share-modal")?.classList.add("hidden");
  getEl("btn-share-view")?.focus();
}

async function copyFrom(id: string, done: string): Promise<void> {
  const box = getEl(id);
  const status = getEl("share-status");
  if (!box) return;
  try {
    await navigator.clipboard.writeText(box.value);
    if (status) status.textContent = done;
  } catch (_err) {
    box.focus();
    box.select();
    if (status) status.textContent = "Selected: press Ctrl+C (⌘C on a Mac) to copy.";
  }
}

let urlTimer: any = null;
let chipFrame = 0;
/** Keep the address bar on the current view, so copying it from the browser shares the view too. */
function scheduleUrlSync(): void {
  if (!state.viewReady) return;
  // 2026-12-22: "Reset map" answers the click at once; the address can wait
  if (resetTo && !chipFrame) chipFrame = requestAnimationFrame(() => { chipFrame = 0; renderFilterChips(); });
  if (urlTimer) clearTimeout(urlTimer);
  urlTimer = setTimeout(() => {
    renderFolds();
    try {
      const drawerOpen = !getEl("report-drawer")?.classList.contains("hidden");
      window.history.replaceState(window.history.state, "", viewLink(drawerOpen, embedMode, true));
      keepWelcomeAddress();
      const oe = getEl("oembed-link"); // 2026-12-11: oEmbed discovery for the view on screen
      if (oe) oe.setAttribute("href", `/api/oembed?url=${encodeURIComponent(viewLink(false, false))}&format=json`);
      updateEmbedBar();
      if (resetTo) renderFilterChips(); // 2026-12-22: "Reset map" comes and goes with the changes
    } catch (_err) {
      // Some embedded contexts refuse history changes; the Share view button still works.
    }
  }, 500);
}

/** Settings that must be in place before the map is built (background, layer, relief, opacity, years, level). */
function applyViewEarly(v: ViewState): void {
  dots.auto = v.dots === "auto" || (!v.dots && !embedMode); // 2026-12-27
  if (v.dots && !dots.auto) {
    dots.mode = v.dots;
    dots.chosen = true;
  }
  if (v.dotsOnly) dots.only = v.dotsOnly;
  fadeOthers = Boolean(v.fadeOthers);
  hideLivebearers = Boolean(v.hideLivebearers);
  const springsBox: any = getEl("toggle-springs");
  if (springsBox) springsBox.checked = Boolean(v.springs);
  for (const k of v.show || []) { const box: any = getEl(`toggle-${k}`); if (box) box.checked = true; }
  if (v.background && (v.background === "none" || v.background === "gibs" || BASEMAPS.some((b) => b.id === v.background))) {
    state.basemap = v.background;
    const sel = getEl("select-basemap");
    if (sel) sel.value = state.basemap;
  }
  if (v.date) {
    state.gibsDate = v.date;
    state.gibsDateFromLink = true;
  }
  if (v.date2) state.gibsCompareDate = v.date2;
  if (v.comparePos !== undefined) state.comparePos = v.comparePos;
  const metricSel = getEl("select-metric");
  if (v.metric && metricSel && [...metricSel.options].some((o: any) => o.value === v.metric)) {
    state.selectedMetric = v.metric;
    metricSel.value = v.metric;
  }
  stillTogether = Boolean(v.together);
  if (v.month !== undefined) state.monthIndex = v.month;
  if (v.lockScale) state.monthScale = "lock";
  if (v.monthScale === "month" || v.monthScale === "tropical") state.monthScale = v.monthScale; // 2026-12-13; tropical 2026-12-14
  const mm = selectedMonthly();
  if (v.threshold !== undefined && mm && mm.season) state.seasonThreshold[mm.season] = v.threshold;
  if (v.seasonTotal) state.seasonMeasure = "total";
  if (v.hillshade) state.hillshade = true;
  if (v.elevation) state.elevationColours = true;
  if (v.terrain) {
    // 2026-12-14: on phones a link does not switch on 3D terrain, the heaviest layer for a phone's graphics; Layers can
    state.terrain3d = !(window.innerWidth <= SHEET_MAX_WIDTH && window.matchMedia("(pointer: coarse)").matches);
    state.exaggeration = v.terrain;
  }
  if (v.opacity) state.opacity = { ...state.opacity, ...v.opacity };
  if (v.records) state.recordFilters = decodeFilters(v.records);
  renderRecordFilters();
  if (v.hide) {
    state.showBasins = !v.hide.includes("basins");
    state.showOccurrences = !v.hide.includes("records");
    state.showApproved = !v.hide.includes("approved");
    const set = (id: string, on: boolean) => {
      const el = getEl(id);
      if (el) el.checked = on;
    };
    set("toggle-basins", state.showBasins);
    set("toggle-occurrences", state.showOccurrences);
    set("toggle-approved", state.showApproved);
  }
  if (v.years) {
    state.minYear = v.years[0];
    state.maxYear = v.years[1];
    const a = getEl("filter-year-min");
    const b = getEl("filter-year-max");
    if (a) a.value = String(state.minYear);
    if (b) b.value = String(state.maxYear);
  }
  const levelSel = getEl("select-basin-level");
  if (v.level && (v.level === "auto" || state.levels.some((l) => l.key === v.level))) {
    state.levelMode = v.level;
    if (levelSel) levelSel.value = v.level;
  }
  renderReliefControls();
  renderImageryControls();
  renderOpacityControls();
  renderClimateControls();
}

let resolveMapLoaded: any = null;
const mapLoadedPromise: Promise<void> = new Promise((res) => {
  resolveMapLoaded = res;
});

/** Settings that need the map, the names or a basin file: selection, pinned basin, comparison, camera. */
/** The taxon or species an address names, as a selection; null when this map has none of them (2026-12-24: also read
 *  before the map is made, for its opening view). */
function selectionOfView(v: ViewState): TaxonEntry | null {
  const find = (t: { kind: string; label: string }) => {
    const w = t.label.toLowerCase();
    return state.taxonEntries.find((e) => e.kind === t.kind && e.label.toLowerCase() === w) || state.taxonEntries.find((e) => e.label.toLowerCase() === w) || null;
  };
  if (v.taxon && v.moreTaxa && v.moreTaxa.length) {
    // 2026-12-13: several groups together (taxon=family:A,genus:B): one selection of all their species
    const parts = [v.taxon, ...v.moreTaxa].map((t) => ({ t, e: find(t) })).filter((x) => x.e) as { t: any; e: TaxonEntry }[];
    const keys = [...new Set(parts.flatMap((x) => x.e.speciesKeys))];
    if (!keys.length) return null;
    const rows = keys.map((k) => state.rowByKey.get(String(k))).filter(Boolean);
    return {
      kind: "group",
      label: v.groupLabel || parts.map((x) => x.e.label).join(" + "),
      groupLabel: v.groupLabel || "",
      detail: `${keys.length} species`,
      speciesKeys: keys,
      norm: "",
      bbox: mainRecordsBounds(rows as any) || undefined, // 2026-12-19: main species only
      taxaFromLink: parts.map((x) => ({ kind: x.e.kind, label: x.e.label })),
    } as any;
  }
  if (v.taxon) return find(v.taxon);
  if (!v.species || v.species.length < 2) return null;
  const matched = v.species.filter((k) => state.rowByKey.has(String(k)));
  if (!matched.length) return null;
  const rows = matched.map((k) => state.rowByKey.get(String(k))).filter(Boolean);
  return {
    kind: "group",
    // 2026-12-19: label= (the sender's name for the list, e.g. a genus in an older sense) leads; species keep their CoL names
    label: v.groupLabel || (matched.length === 1 ? String((rows[0] as any).name) : `${matched.length} species from link`),
    detail: matched.length < v.species.length ? `${matched.length} of ${v.species.length} in this map` : `${matched.length} species`,
    groupLabel: v.groupLabel || "",
    speciesKeys: matched,
    norm: "",
    bbox: mainRecordsBounds(rows as any) || undefined, // 2026-12-19: a few-record species' stray record does not widen the view
    fromSpeciesLink: true,
    linkKeys: v.species.map(String),
  } as any;
}

/** 2026-12-13: the linked species this map does not have: which other maps have them. */
async function findElsewhere(v: ViewState): Promise<void> {
  linkElsewhere = null;
  const missing = v.species && v.species.length >= 2 ? v.species.filter((k) => !state.rowByKey.has(String(k))) : [];
  if (!missing.length || state.datasets.length < 2) return;
  try {
    linkElsewhere = { total: v.species!.length, ...speciesElsewhere(await loadSpeciesMaps(), missing, state.datasets.map((d) => d.id), state.dataset ? state.dataset.id : "default") };
  } catch (_err) {
    linkElsewhere = null;
  }
  renderSpeciesKey();
}

async function applyViewLate(v: ViewState): Promise<void> {
  if (!state.usingMapLibre || !state.mapInstance) { // 2026-12-28: the simplified map: the species and the place of a link were dropped
    const asked = selectionOfView(v);
    if (asked) applySelection(asked);
    if (v.place && v.place.length) {
      await state.countriesReady;
      setPlaceFilter(v.place, v.placeMode === "fade" ? "fade" : "only", false);
    }
    await findElsewhere(v);
    void tellLink(v);
    return;
  }
  const map = state.mapInstance;
  // Wait until the style itself is parsed (layers can be added), not for every tile.
  // MapLibre reads it in an animation frame, so a map out of sight waits here until it is seen (visibletime.ts).
  const styleReady = new Promise<void>((res) => {
    const clock = startVisibleClock();
    let done = false;
    const check = () => {
      if (done || !(styleUsable(map) || clock.elapsed() > STYLE_LIMIT_MS)) return;
      done = true;
      clearInterval(timer);
      clock.stop();
      map.off("styledata", check);
      res();
    };
    const timer = setInterval(check, 150);
    map.on("styledata", check);
    check();
  });
  await Promise.race([mapLoadedPromise, styleReady]);
  // A map with one basin level starts with it switched off, until the map's "load" (every tile, imagery too): an embed
  // was then drawn without its basins.
  if (embedMode && state.showBasins && styleUsable(map) && !basinLayersShown(map).length) syncMapFiltersAndLayers();
  const taxon = v.taxon;
  const asked = selectionOfView(v);
  if (taxon && v.moreTaxa && v.moreTaxa.length) {
    if (asked) applySelection(asked);
    // 2026-12-25: a link with several groups and sp= or rk= (the Texas story) stayed on plain outlines
    if (asked && v.spread !== undefined) void startSpread(v.spread);
    if (asked && v.risk) void runRisk(v.risk);
  } else if (taxon) {
    if (asked) {
      applySelection(asked);
      if (embedMode && overlayParent) {
        hostTaxonMatched = viewTaxonMatched(v);
        state.showOccurrences = hostTaxonMatched;
        syncMapFiltersAndLayers();
      }
    }
    if (asked && v.spread !== undefined) void startSpread(v.spread);
    if (asked && v.risk) void runRisk(v.risk);
  } else if (v.species && v.species.length >= 2) {
    if (asked) applySelection(asked);
    await findElsewhere(v);
    await overlayLinkedSpecies(v);
    renderSpeciesKey();
  }
  void tellLink(v);
  if (v.trace) void setTrace(v.trace.kind, v.trace.level, v.trace.id, v.trace.main);
  if (v.springs) void ensureSpringLayers();
  if (v.show?.includes("rivers")) ensureRiverLayers();
  if (v.show?.includes("lakes")) ensureLakeLayers();
  if (v.lake) void pickLake(v.lake);
  if (v.overlays && v.overlays.length && !(v.species && v.species.length >= 2)) {
    for (const id of parseOverlayIds(v.overlays.join(","), state.dataset ? state.dataset.id : "default")) await setOverlay(id, true);
  }
  if (v.place && v.place.length) {
    await state.countriesReady; // names and extents for the bar
    setPlaceFilter(v.place, v.placeMode === "fade" ? "fade" : "only", !v.camera);
  }
  if (v.pin && state.manifest) {
    try {
      const url = resolveDataUrl(state.publicDataUrl, `/releases/${state.manifest.current_version}/${v.pin.shard}`);
      const doc = await fetchJsonWithTimeout(url, 8000);
      const shard: any = shardEntry(doc, v.pin.id);
      if (shard && shard.basin) {
        state.pinned = basinSnapshot(state.manifest, shard.basin, shard, v.pin.level);
        pinnedBasin = { props: shard.basin, shard };
        pinnedShard = v.pin.shard;
        setPinnedHighlight();
        // 2026-12-24: the file has only its code: its name, once the names are in
        void Promise.all([loadWorldNames(), northAmerican(v.pin.id) ? loadHucNames(v.pin.level) : null]).then(() => {
          const name = (withBasinName(basinNames, shard.basin) as any).basin_name;
          if (!name || !state.pinned || state.pinned.id !== String(shard.basin.hybas_id) || state.pinned.name === name) return;
          state.pinned = { ...state.pinned, name };
          renderFilterChips();
          if (state.report && state.report.kind === "basin") redrawReport();
        });
      }
    } catch (_err) {
      // The pinned basin could not be loaded: open the view without it.
    }
  }
  if (v.compare && state.basemap === "gibs") setCompare(true);
  if (v.camera) {
    const c = v.camera;
    map.jumpTo({ center: [c.lng, c.lat], zoom: c.zoom, bearing: c.bearing, pitch: c.pitch });
  }
}

// 2026-12-13: the basin shown in the side panel or report, outlined in orange with a light tint on the map
/** 2026-12-19: MapLibre's getStyle() is undefined while a style loads (at start, and after a background change), and
 * adding layers then throws. A species link opened before the style had loaded crashed the start-up here
 * ("Cannot read properties of undefined (reading 'layers')") and left the map at world view. */
function styleLayers(map: any): any[] {
  const st = map && map.getStyle ? map.getStyle() : null;
  return st && Array.isArray(st.layers) ? st.layers : [];
}

/** True when the style is ready; else runs fn once the map is next idle (once per key) and returns false. */
const styleWaits = new Set<string>();
function styleReady(map: any, key: string, fn: () => void): boolean {
  if (map && map.getStyle && map.getStyle()) return true;
  if (map && !styleWaits.has(key)) {
    styleWaits.add(key);
    map.once("idle", () => { styleWaits.delete(key); fn(); });
  }
  return false;
}

let basinHighlightKey = "";
function syncBasinHighlight(): void {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return;
  if (!styleReady(map, "basin-highlight", syncBasinHighlight)) return; // 2026-12-19
  const r = state.report;
  const want = r && r.kind === "basin" && r.props ? `${r.level}:${r.props.hybas_id}` : "";
  if (want === basinHighlightKey && (!want || map.getLayer("basin-sel-line-0"))) return;
  for (const l of styleLayers(map).filter((x: any) => /^basin-sel-(fill|line)-/.test(x.id))) map.removeLayer(l.id);
  basinHighlightKey = want;
  if (!want) return;
  const entry = state.levelLayers[r.level];
  if (!entry) return;
  const before = state.mapLayerIds.occurrences.find((id: string) => map.getLayer(id));
  entry.fill.forEach((fillId: string, i: number) => {
    const layer = map.getLayer(fillId);
    if (!layer) return;
    const filter = withBaseExclusion(["==", ["to-string", ["get", "hybas_id"]], String(r.props.hybas_id)], fillId, r.level);
    map.addLayer({ id: `basin-sel-fill-${i}`, type: "fill", source: layer.source, "source-layer": layer.sourceLayer, filter, ...partZoomProps(fillId),
      paint: { "fill-color": "#f97316", "fill-opacity": 0.14 } }, before);
    map.addLayer({ id: `basin-sel-line-${i}`, type: "line", source: layer.source, "source-layer": layer.sourceLayer, filter, ...partZoomProps(fillId),
      paint: { "line-color": "#f97316", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 2.5, 10, 4] } }, before);
  });
}

function addReportHighlight(map: any, levelKey: string, hybasId: string): string[] {
  const added: string[] = [];
  const entry = state.levelLayers[levelKey];
  if (!entry) return added;
  entry.fill.forEach((fillId: string, i: number) => {
    const layer = map.getLayer(fillId);
    if (!layer) return;
    const id = `report-highlight-${i}`;
    if (map.getLayer(id)) map.removeLayer(id);
    map.addLayer({
      id, type: "line", source: layer.source, "source-layer": layer.sourceLayer, ...partZoomProps(fillId),
      filter: ["==", ["to-string", ["get", "hybas_id"]], String(hybasId)],
      paint: { "line-color": "#f97316", "line-width": 3.5 },
    });
    added.push(id);
  });
  return added;
}

/** 2026-12-13: a white veil over every basin of the level except this one, above the record dots and under the
 * orange outline, for the report's close-up picture. Returns the layer ids to remove after the picture. */
function addReportMask(map: any, levelKey: string, hybasId: string): string[] {
  const added: string[] = [];
  const entry = state.levelLayers[levelKey];
  if (!entry) return added;
  const before = map.getLayer("report-highlight-0") ? "report-highlight-0" : undefined;
  entry.fill.forEach((fillId: string, i: number) => {
    const layer = map.getLayer(fillId);
    if (!layer) return;
    const id = `report-mask-${i}`;
    if (map.getLayer(id)) map.removeLayer(id);
    map.addLayer({
      id, type: "fill", source: layer.source, "source-layer": layer.sourceLayer, ...partZoomProps(fillId),
      filter: withBaseExclusion(["!=", ["to-string", ["get", "hybas_id"]], String(hybasId)], fillId, levelKey),
      paint: { "fill-color": "#ffffff", "fill-opacity": 0.62 },
    }, before);
    added.push(id);
  });
  return added;
}

/** 2026-12-13: records per family (or genus) in a basin, from its species list, for the picture's dot key. */
function basinGroupCounts(shard: any): Map<string, number> | null {
  if (!shard || !Array.isArray(shard.species) || !(dots.mode === "family" || dots.mode === "genus" || dots.mode === "species")) return null;
  const out = new Map<string, number>();
  for (const sp of shard.species) {
    const label = dots.mode === "family" ? String(sp.family || "") : dots.mode === "species"
      ? String((state.rowByKey.get(String(sp.taxonKey)) || {}).name || sp.scientificName || "")
      : String(sp.genus || String(sp.scientificName || "").split(" ")[0] || "");
    if (!label) continue;
    out.set(label, (out.get(label) || 0) + (Number(sp.count) || 0));
  }
  return out.size ? out : null;
}

/** The map fitted to the report's basin (highlighted) or country, with key and legend, as a PNG data URL. */
async function captureReportMap(title: string, step: (pct: number, text: string) => void = () => {}): Promise<{ main: string; context: string }> {
  const map = state.mapInstance;
  const r = state.report;
  const manifest: any = state.manifest;
  if (!state.usingMapLibre || !map || !r || !manifest) return { main: "", context: "" };
  const camera = { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
  const levelMode = state.levelMode;
  let highlights: string[] = [];
  try {
    if (r.kind === "basin") {
      const bb = r.shard && r.shard.bbox;
      state.levelMode = r.level;
      syncMapFiltersAndLayers();
      highlights = addReportHighlight(map, r.level, r.props.hybas_id);
      if (Array.isArray(bb)) map.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: 50, duration: 0, maxZoom: 11, bearing: 0, pitch: 0 });
    } else if (r.kind === "species") {
      const bb = r.row ? speciesFitBox([r.row], r.row.bbox, "species") : null;
      if (Array.isArray(bb) && bb.length === 4) {
        map.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: 50, duration: 0, maxZoom: nearestZoom(state.sensitive, [r.row.key]), bearing: 0, pitch: 0 });
      }
    } else if (r.kind === "countries") {
      const bb = r.combined && r.combined.bbox;
      if (Array.isArray(bb) && bb.length === 4) map.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: 50, duration: 0, maxZoom: 8, bearing: 0, pitch: 0 });
    } else {
      const c = r.country && r.country.bbox;
      // 2026-12-12: fit the place's records (this used to centre on the bbox's south-west corner)
      if (Array.isArray(c) && c.length === 4) map.fitBounds([[c[0], c[1]], [c[2], c[3]]], { padding: 50, duration: 0, maxZoom: 8, bearing: 0, pitch: 0 });
      else if (Array.isArray(c) && c.length >= 2) map.jumpTo({ center: [c[0], c[1]], zoom: 4, bearing: 0, pitch: 0 });
    }
    step(35, `Fitting the map to the ${r.kind === "basin" ? "basin" : r.kind === "species" ? "species' records" : "place"}…`);
    await waitForIdle(map, 12000);
    step(65, "Drawing the map…");
    updateChoropleth();
    await waitForIdle(map, 4000);
    step(72, "Taking the map picture…");
    // 2026-12-13: in a basin's close-up, everything outside the basin is faded so its own records stand out
    let mask: string[] = [];
    if (r.kind === "basin") {
      mask = addReportMask(map, r.level, r.props.hybas_id);
      if (mask.length) await waitForIdle(map, 3000);
    }
    const canvas = await captureMapCanvas(map);
    for (const id of mask) if (map.getLayer(id)) map.removeLayer(id);
    const ratio = canvas.width / map.getCanvas().clientWidth;
    const keyOpts: ExportKeyOptions = r.kind === "basin" ? { groupCounts: basinGroupCounts(r.shard), countsLabel: "in this basin" } : {};
    const main = composeExport(canvas, ratio, title, true, manifest, undefined, keyOpts).toDataURL("image/png");
    // 2026-12-13: and the basin among its surroundings: a view about four times as wide, same layers
    let context = "";
    const sbb: any = r.kind === "species" && r.row && Array.isArray(r.row.bbox) && r.row.bbox.length === 4 ? speciesFitBox([r.row], r.row.bbox, "species") : null;
    // species: a wider view only while the records span less than a continent (wider is just the world map)
    const bb = r.kind === "basin" && r.shard ? r.shard.bbox : sbb && sbb[2] - sbb[0] < 60 && sbb[3] - sbb[1] < 40 ? sbb : null;
    const factor = r.kind === "species" ? 1.5 : 2;
    if (Array.isArray(bb) && bb.length === 4) {
      step(80, "Zooming out for the surroundings…");
      const w = Math.max(bb[2] - bb[0], 0.2) * (factor / 2), h = Math.max(bb[3] - bb[1], 0.2) * (factor / 2);
      const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
      map.fitBounds([[cx - w * 2, Math.max(-85, cy - h * 2)], [cx + w * 2, Math.min(85, cy + h * 2)]], { padding: 30, duration: 0, maxZoom: r.kind === "species" ? nearestZoom(state.sensitive, [r.row.key], 6) : 9, bearing: 0, pitch: 0 });
      await waitForIdle(map, 10000);
      updateChoropleth();
      await waitForIdle(map, 3000);
      step(88, "Taking the surroundings picture…");
      const c2 = await captureMapCanvas(map);
      context = composeExport(c2, c2.width / map.getCanvas().clientWidth, r.kind === "species" ? `${title}: wider view` : `${title} and its surroundings`, true, manifest).toDataURL("image/png");
    }
    return { main, context };
  } catch (_err) {
    return { main: "", context: "" };
  } finally {
    for (const id of highlights) if (map.getLayer(id)) map.removeLayer(id);
    state.levelMode = levelMode;
    syncMapFiltersAndLayers();
    map.jumpTo(camera);
  }
}

/** 2026-12-14: download links for the citation as BibTeX and RIS (data: links, so they work in reports and embeds). */
function citeFilesHtml(manifest: any, title: string, link: string, today: string): string {
  const name = `basinmap-${String((manifest && manifest.current_version) || "release").replace(/[^A-Za-z0-9.-]+/g, "-")}`;
  const bib = `data:application/x-bibtex;charset=utf-8,${encodeURIComponent(citationBibtex(manifest, title, link, today))}`;
  const ris = `data:application/x-research-info-systems;charset=utf-8,${encodeURIComponent(citationRis(manifest, title, link, today))}`;
  return `Download: <a href="${escapeHtml(bib)}" download="${name}.bib">BibTeX</a> · <a href="${escapeHtml(ris)}" download="${name}.ris" title="For Zotero, Mendeley and EndNote">RIS (Zotero, Mendeley, EndNote)</a>`;
}

/** 2026-12-11: "Cite this map" on the Provenance card: shows the citation for the current view and copies it. */
function bindCiteButton(): void {
  const btn = getEl("cite-btn");
  if (!btn) return;
  btn.addEventListener("click", async () => {
    const all = onOpeningView();
    const text = all ? citationOfAll(state.manifest, state.datasets.length, viewLink(false), isoDate(new Date())) : citationText(state.manifest, state.dataset ? state.dataset.title : "", viewLink(false), isoDate(new Date()));
    const pre = getEl("cite-text");
    const status = getEl("cite-status");
    if (pre) { pre.textContent = text; pre.hidden = false; }
    const files = getEl("cite-files");
    if (files && all) files.hidden = true; // one file for each map: they are on the page of maps
    else if (files) { files.innerHTML = citeFilesHtml(state.manifest, state.dataset ? state.dataset.title : "", viewLink(false), isoDate(new Date())); files.hidden = false; }
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch (_err) {
      copied = false;
    }
    if (status) status.textContent = copied ? "Copied." : "Select the text below to copy it.";
  });
}

/** A basin report over every map: the GBIF downloads behind the other maps' species. */
function otherDownloads(r: any): string[] {
  const own = state.manifest?.provenance?.gbif_doi || "";
  const dois = ((r.life as LifeRead | undefined)?.downloads || []).filter((d) => d !== own);
  return dois.length ? [`Records of the other maps: GBIF.org occurrence downloads ${dois.map((d) => `doi:${d}`).join(", ")}.`] : [];
}

function reportSources(manifest: any): string[] {
  const out: string[] = [];
  const doi = manifest?.provenance?.gbif_doi || "";
  out.push(`Occurrence records: GBIF.org occurrence download doi:${doi} (${manifest?.provenance?.gbif_download_created ? String(manifest.provenance.gbif_download_created).slice(0, 10) : "date in manifest"}); each record keeps its own license (CC0, CC BY or CC BY-NC).`);
  out.push("Basins: HydroBASINS v1c, Lehner, B. & Grill, G. (2013). Hydrological Processes 27(15): 2171-2186. www.hydrosheds.org");
  const atlas = manifest?.environment?.source;
  if (atlas) out.push(`Climate and habitat: ${atlas.citation || atlas.name} (${atlas.license || "CC BY 4.0"}).`);
  const tax = manifest?.provenance?.taxonomy;
  if (tax && tax.source) out.push(`Names: ${tax.source}${tax.source_doi ? `, doi:${tax.source_doi}` : ""} (CC BY 4.0).`);
  out.push("IUCN Red List categories as reported by GBIF (IUCN Red List of Threatened Species).");
  if (manifest?.layers?.griis) out.push(`Introduced-species listings: ${GRIIS_SOURCE}. ${GRIIS_ABOUT}`);
  if (manifest?.field_definitions?.introduced_count) out.push(`Native/introduced statements: ${ESTABLISHMENT_SOURCE}.`);
  const bm = state.basemap !== "none" ? BASEMAPS.find((b) => b.id === state.basemap) : null;
  if (bm) out.push(`Background map: ${plainAttribution((bm as any).attribution)}.`);
  if (state.basemap === "gibs") out.push(`${GIBS_CREDIT}, ${state.gibsDate}.`);
  if (state.hillshade || state.elevationColours || state.terrain3d) out.push(`${TERRAIN_CREDIT}.`);
  out.push(`basinmap.org release ${manifest?.current_version || ""}, generated ${String(manifest?.generated_at || "").slice(0, 10)}.`);
  return out;
}

function buildFullReport(mapImage: string): FullReport | null {
  const r = state.report;
  const manifest: any = state.manifest;
  if (!r || !manifest) return null;
  const today = new Date().toISOString().slice(0, 10);
  const doi = manifest?.provenance?.gbif_doi || "";
  const shown = displayMetric();
  const scope: string[] = [];
  if (state.dataset && !(r.kind === "basin" && onOpeningView())) scope.push(`Dataset: ${state.dataset.title}.`);
  if (r.kind === "country") {
    const c = r.country;
    const isState = c.kind === "state";
    const name = placeName(c.code, isState);
    scope.push(isState
      ? `Records whose GBIF country code is ${c.country} and that lie in ${c.name} (Natural Earth admin-1 ${c.iso || c.code}, or within a few km of it), in release ${manifest.current_version}.`
      : `Records whose GBIF country code is ${c.code === "unknown" ? "missing" : c.code}, in release ${manifest.current_version}.`);
    scope.push(`Map: the map at the time of the report, centered on ${name}; ${colourNote(shown)}.`);
    const doubt = doubtfulAt(r, c);
    const split = setApart((c.species || []) as any[], (sp) => String(sp.key), doubt);
    const apartLine = apartText(split.apart.map((sp: any) => String(sp.name)), Boolean((r as any).apart));
    if (apartLine) scope.push(apartLine);
    const species = sortChecklist((r as any).apart ? c.species || [] : split.kept, "count").map((sp: any) => ({
      name: sp.name, family: sp.family || "", iucn: sp.iucn || "NE", count: Number(sp.count || 0), years: "",
      linksHtml: referenceLinksHtml(sp.key, sp.name, 5),
      url: speciesReportUrl(sp.key),
      status: state.griis ? griisText(griisForCountries(state.griis, sp.key, { [isState ? c.country : c.code]: 1 }), ccName) : "",
    }));
    return {
      kind: "country", title: name, kindLabel: isState ? "State report" : undefined, subtitle: isState
        ? `${c.type || "State or province"}${c.iso ? ` · ISO 3166-2 ${c.iso}` : ""}`
        : `${CONTINENT_NAMES[c.continent || "unknown"] || ""}${c.code !== "unknown" ? ` · ISO 3166-1 ${c.code}` : ""}`,
      generated: today, release: manifest.current_version, doi, link: reportPageLink(), mapImage,
      mapCaption: `${name}: GBIF records and basins in release ${manifest.current_version}.`,
      metrics: [
        { label: "Records", value: Number(c.occurrence_count || 0).toLocaleString("en-US") },
        { label: "Species", value: String((r as any).apart ? c.species_count : Number(c.species_count) - split.apart.length) },
        { label: "Threatened species", value: String(split.apart.length && !(r as any).apart ? split.threatened : c.threatened_species) },
        { label: "Years", value: c.min_year ? `${c.min_year}–${c.max_year}` : "undated" },
      ],
      scope, species, climateHtml: "", climateSource: "", habitat: [], context: [], appendix: null, includeAppendix: false,
      sources: reportSources(manifest),
      notes: [
        "Countries are GBIF's interpreted country code for each record (ISO 3166-1). A record's country is where it was collected, not where the species is native.",
        ...(isState ? [`States and provinces: the Natural Earth (public domain) first-level division of the record's country that contains it, or the nearest one within a few km.`] : []),
        "Counts reflect where people have recorded and published data to GBIF, not a complete inventory.",
        "Threatened means IUCN Red List categories CR, EN or VU.",
      ],
    };
  }
  if (r.kind === "countries") {
    const cb = r.combined;
    const name = countriesReportTitle(r.codes, 4);
    const modeLabel = COUNTRY_MODE_LABELS[r.mode].toLowerCase();
    scope.push(`Records ${r.codes.some((c: string) => isStateCode(c)) ? "in" : "whose GBIF country code is"} one of ${r.codes.join(", ")}, in release ${manifest.current_version}.`);
    scope.push(`Species list: ${modeLabel}${r.query ? `, matching “${r.query}”` : ""}${r.iucn === "threatened" ? ", threatened only" : ""}.`);
    scope.push(`Map: the map at the time of the report, fitted to ${name}; ${colourNote(shown)}.`);
    const kept = combinedKept(r);
    const doubt = doubtfulOver(r, r.codes);
    const apartLine = apartText(cb.species.filter((sp: any) => doubt.has(String(sp.key))).map((sp: any) => String(sp.name)), Boolean((r as any).apart));
    if (apartLine) scope.push(apartLine);
    const species = countriesReportSpecies(r).map((sp: any) => ({
      name: sp.name, family: sp.family || "", iucn: sp.iucn || "NE", count: Number(sp.count || 0),
      years: r.codes.map((c: string) => (sp.by[c] ? `${c} ${Number(sp.by[c]).toLocaleString("en-US")}` : "")).filter(Boolean).join(" · "),
      linksHtml: referenceLinksHtml(sp.key, sp.name, 5),
      url: speciesReportUrl(sp.key),
      status: state.griis ? griisText(griisForCountries(state.griis, sp.key, sp.by), ccName) : "",
    }));
    return {
      kind: "countries", title: name, kindLabel: r.codes.some((c: string) => isStateCode(c)) ? "Places report" : undefined, subtitle: `${r.codes.length} ${r.codes.some((c: string) => isStateCode(c)) ? "places" : "countries"} · ${COUNTRY_MODE_LABELS[r.mode]}`,
      yearsLabel: r.codes.some((c: string) => isStateCode(c)) ? "By place" : "By country",
      generated: today, release: manifest.current_version, doi, link: reportPageLink(), mapImage,
      mapCaption: `${name}: GBIF records and basins in release ${manifest.current_version}.`,
      metrics: [
        { label: "Records", value: Number(cb.occurrence_count || 0).toLocaleString("en-US") },
        { label: "Species", value: String(kept.length) },
        { label: "Threatened species", value: String(kept.filter((sp: any) => ["CR", "EN", "VU"].includes(sp.iucn)).length) },
        { label: "Years", value: cb.min_year ? `${cb.min_year}–${cb.max_year}` : "undated" },
      ],
      scope, species, climateHtml: "", climateSource: "", habitat: [], context: [], appendix: null, includeAppendix: false,
      sources: reportSources(manifest),
      notes: [
        "Countries are GBIF's interpreted country code for each record (ISO 3166-1). A record's country is where it was collected, not where the species is native.",
        ...(r.codes.some((c: string) => isStateCode(c)) ? ["States and provinces: the Natural Earth (public domain) first-level division of the record's country that contains it, or the nearest one within a few km."] : []),
        "Records are added up across the chosen places; a species counts once. The last column lists records per place.",
        "Counts reflect where people have recorded and published data to GBIF, not a complete inventory.",
        "Threatened means IUCN Red List categories CR, EN or VU.",
      ],
    };
  }
  if (r.kind === "species") return buildSpeciesFullReport(r, manifest, today, doi, mapImage, scope);
  const props: any = r.props;
  const shard: any = r.shard;
  const env = shard.environment || null;
  const lvl = state.levels.find((l) => l.key === r.level);
  const huc: HucEntry[] = Array.isArray((r as any).huc) && !isStandIn(props) ? (r as any).huc : [];
  if (isStandIn(props)) {
    scope.push(`Stand-in basin ${props.hybas_id} · ${Number(props.sub_area_km2 || 0).toLocaleString("en-US")} km². ${STAND_IN_NOTE}`);
  } else {
    scope.push(`${lvl ? levelLabel(lvl.level) : "HydroBASINS"} · HYBAS_ID ${props.hybas_id} · Pfafstetter ${props.pfaf_id} · ${Number(props.sub_area_km2 || 0).toLocaleString("en-US")} km².`);
    if (huc.length) scope.push(`USGS HUC-8: ${hucText(huc, 4)}. ${HUC_NOTE}`);
    if ((r as any).riverRecords) scope.push(`Sampling on this river: ${(r as any).riverRecords}`);
  }
  const joinsMaps = ((r as any).scope || "all") === "all" && Array.isArray((r as any).others) && (r as any).others.length > 0;
  scope.push(`GBIF records ${joinsMaps ? "of every map of basinmap.org" : `in release ${manifest.current_version}`} whose coordinates fall inside this basin polygon; the map's year and species filters do not change these numbers.`);
  scope.push(`Map: the basin outlined in orange, with everything outside it faded in the close-up; ${colourNote(shown)}${state.selection ? `, records highlighted for ${state.selection.label}` : ""}. The key under each map says what the dot colors mean.`);
  const found = (r as any).life && (r as any).life.life.species.length ? completenessOf((r as any).life.life) : undefined;
  if (found !== undefined) scope.push(`Over every map. ${completenessText(found)} ${completenessMethod(found)}`.trim());
  // every map's species, as in the panel, unless "This map only" is chosen there
  const ownTitle = state.dataset ? String(state.dataset.title || state.dataset.id) : "this map";
  const everyMap = ((r as any).scope || "all") === "all" && Array.isArray((r as any).others) && (r as any).others.length > 0;
  const inBasin: any[] = everyMap ? foldRenamed(mergeChecklists({ id: state.dataset ? String(state.dataset.id) : "default", title: ownTitle, species: shard.species || [] }, (r as any).others), (r as any).life ? (r as any).life.life.species : []) : shard.species || [];
  if (everyMap) scope.push(`The species list and its counts join every map of basinmap.org with records here. ${onOpeningView() ? "" : `The dots on the map are those of one map: ${shortTitle(ownTitle)}.`}`.trim());
  const everySampling: Sampling | null = everyMap && (r as any).life ? ((r as any).life as LifeRead).sampling : null;
  const split = setApart(inBasin, (sp) => String(sp.taxonKey), doubtfulOf(r, inBasin));
  const inReport: any[] = (r as any).apart ? inBasin : split.kept;
  const apartLine = apartText(split.apart.map((sp: any) => String(sp.scientificName)), Boolean((r as any).apart));
  if (apartLine) scope.push(apartLine);
  const wild = wildIn((r as any).life?.life);
  const standing = standingIn((r as any).life?.life);
  const ours = (key: any) => { const s = standing(key); return s && counts(s) ? `${labelName(s)} (our estimate)` : ""; };
  const species = sortChecklist(inReport, "count").map((sp: any) => ({
    name: sp.scientificName, family: sp.family || "", iucn: sp.iucnRedListCategory || "NE", count: Number(sp.count || 0),
    years: sp.firstYear ? `${sp.firstYear}–${sp.lastYear}` : "", linksHtml: referenceLinksHtml(sp.taxonKey, sp.scientificName, 5, standing(sp.taxonKey)),
    url: speciesReportUrl(sp.taxonKey, sp.own === false && sp.maps?.[0]?.id),
    origin: statusOf(sp.est), // 2026-12-14: for the breakdown bars
    status: [ours(sp.taxonKey), statusText(sp.est), state.griis ? (griisText(griisForCountries(state.griis, sp.taxonKey, shard.countries), ccName, wild(sp.taxonKey))
      || griisElsewhereText(griisSameContinent(state.griis, sp.taxonKey, shard.countries), ccName)) : ""].filter(Boolean).join(" · "),
  }));
  const threat = threatOf(inReport, (r as any).life);
  const notFish = everyMap && (r as any).life ? ((r as any).life as LifeRead).life.species.filter((s) => NOT_FISH_GROUPS.has(s.group) && livesHere(s)).length : 0;
  if (notFish) scope.push(`${notFish.toLocaleString("en-US")} of the species are ${notFishWords(((r as any).life as LifeRead).life.species)}; the rest are fishes.`);
  let climateHtml = "";
  let habitat: any[] = [];
  let context: any[] = [];
  if (env) {
    const chart = climateChartSvg(env.monthly || {}, 520, 220);
    climateHtml = chart
      ? `${seasonsLine(env.monthly)}${chart}<p class="legend-line"><span class="legend-swatch" style="background:#93c5fd"></span>Precipitation (mm per month)
         <span class="legend-swatch" style="background:#dc2626;border-radius:50%"></span>Mean air temperature (°C)</p>
         ${monthlyTableHtml(env.monthly || {}, escapeHtml)}${seasonSummaryHtml(env.monthly || {})}`
      : "";
    habitat = habitatIndicators(manifest, env.scalars || {}).map((i: any) => ({ label: i.label, display: i.display, note: `${i.note} · BasinATLAS v1.0, whole sub-basin, CC BY 4.0` }));
    context = contextValues(manifest, env.scalars || {}, env.classes || {}, Number(props.sub_area_km2)).map((c: any) => ({ label: c.label, display: c.display, note: "" }));
  }
  return {
    kind: "basin", title: props.basin_name || `Basin ${props.hybas_id}`,
    subtitle: isStandIn(props)
      ? `Stand-in island basin (not in HydroBASINS) · ${Number(props.sub_area_km2 || 0).toLocaleString("en-US")} km² · ${props.hybas_id}`
      : `${lvl ? levelLabel(lvl.level) : "HydroBASINS"} · ${Number(props.sub_area_km2 || 0).toLocaleString("en-US")} km² · HYBAS_ID ${props.hybas_id}`,
    generated: today, release: manifest.current_version, doi, link: reportPageLink(), mapImage,
    mapCaption: `${props.basin_name || props.hybas_id} (orange outline) with GBIF records; ${shown.kind === "none" ? "basins as outlines" : `basin colors: ${shown.label}`}.`,
    metrics: [
      { label: everyMap && (r as any).life ? "Records, all maps" : "Records", value: Number(everyMap && (r as any).life ? (r as any).life.life.records : props.occurrence_count || 0).toLocaleString("en-US") },
      { label: everyMap ? "Species, all maps" : "Species", value: inReport.length.toLocaleString("en-US") },
      { label: everyMap ? "Threatened species, all maps" : "Threatened species", value: (r as any).life ? threatText(threat) : String(threat.wild) },
      everyMap && (r as any).life?.life.minYear ? { label: "Years, all maps", value: `${(r as any).life.life.minYear}–${(r as any).life.life.maxYear}` } : { label: everyMap ? "Years, this map" : "Years", value: props.min_year ? `${props.min_year}–${props.max_year}` : "undated" },
    ],
    scope, species, climateHtml, climateSource: env ? `${CLIMATE_SOURCE}. ${CLIMATE_ABOUT}` : "", habitat, context,
    appendix: {
      // over every map: its years and datasets, where the open map's alone used to stand
      basisOfRecord: everySampling ? {} : shard.basis_of_record || {},
      datasets: everySampling ? everySampling.sources.map((s) => ({ name: s.name, count: s.n })) : (shard.datasets || []).map((d: any) => ({ name: d.datasetName, count: Number(d.count || 0) })),
      recordsWithoutSpecies: everySampling ? 0 : Number(shard.records_without_species_rank || 0),
      histogram: everySampling ? everySampling.years : shard.temporal_histogram || {},
    },
    includeAppendix: false,
    comparison: (() => {
      const snap = currentSnapshot();
      const p = state.pinned;
      const two = comparedFaunas();
      return snap && p && p.id !== snap.id
        ? { reference: p.name, rows: compareRows(p, snap, state.monthIndex, two && faunaRows(...two)), note: two ? similarityNote(...two) : "" } : null;
    })(),
    tables: connectedTable(r.connected),
    sources: reportSources(manifest).concat(everyMap ? otherDownloads(r) : []).concat(huc.length ? [`Watersheds: ${HUC_SOURCE} Shown as a cross-reference only.`] : []),
    notes: [
      "A basin's records show where people have recorded and published data to GBIF, not a complete inventory of the species living there.",
      "Species are GBIF species keys in the release's taxonomy; records identified only to genus or family are counted as records.",
      "Threatened means IUCN Red List categories CR, EN or VU as reported by GBIF.",
      "Climate and habitat values describe the whole sub-basin (BasinATLAS “s” attributes), not the exact places where species were recorded. Outlet values (discharge, regulation) are at the basin's pour point.",
    ],
  };
}

// 2026-12-13: the report is prepared here, in the map's own tab, with a progress bar, and its tab opened when it is
// ready. Opening the tab first sent the map's tab to the background, where Chrome stops drawing maps: the picture
// then waited a minute or more ("Preparing the report: fitting the map to the basin…").
let reportCancelled = false;

function reportProgress(pct: number, text: string): void {
  let box = getEl("report-progress");
  if (!box) {
    box = document.createElement("div");
    box.id = "report-progress";
    box.className = "report-progress";
    box.setAttribute("role", "status");
    box.innerHTML = `<div class="rp-card"><strong>Preparing the full report</strong>
      <div class="rp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><span></span></div>
      <p class="rp-text"></p><div class="rp-actions"><button type="button" class="btn btn-small btn-ghost" id="rp-cancel">Cancel</button></div></div>`;
    (document.querySelector(".map-viewport") || document.body).appendChild(box);
    getEl("rp-cancel")?.addEventListener("click", () => { reportCancelled = true; closeReportProgress(); });
  }
  const bar: any = box.querySelector(".rp-bar");
  if (bar) { bar.setAttribute("aria-valuenow", String(pct)); (bar.firstElementChild as any).style.width = `${pct}%`; }
  const t = box.querySelector(".rp-text");
  if (t) t.textContent = text;
}

function closeReportProgress(): void {
  getEl("report-progress")?.remove();
}

async function openFullReport(): Promise<void> {
  const r = state.report;
  if (!r) return;
  const status = getEl("report-full-status");
  reportCancelled = false;
  reportProgress(5, "Starting…");
  if (r.kind === "species") {
    // The species report reads the habitat profile and the basin table: load them first.
    reportProgress(15, "Loading the species' habitat and basin tables…");
    r.profile = await speciesProfile(r.row, profileChoice).catch(() => null);
    r.profileDoc = r.profile?.doc || null;
    if (r.profile?.judged) await loadWorldNames();
    try { r.basinsDoc = await ensureSpeciesBasins(); } catch (_err) { r.basinsDoc = null; }
    r.classes = await speciesClasses(r.row?.key, r.profile?.used || null).catch(() => []);
    reportProgress(22, "Loading the main basin's climate and a few photos…");
    r.water = await fishWater(r.row?.key).catch(() => null);
    await loadSpeciesReportExtras(r);
    try { r.cooccur = await cooccurFor(r.row); } catch (_err) { r.cooccur = null; }
    try { r.publishedIn = publishedInFor(await ensureSpeciesRefs(), r.row?.key); } catch (_err) { r.publishedIn = null; }
  }
  if (r.kind === "basin" && !Array.isArray((r as any).huc) && !isStandIn(r.props)) {
    try { (r as any).huc = await hucFor(String(r.props.hybas_id), r.level, r.shard?.bbox); } catch (_err) { (r as any).huc = []; }
  }
  if (r.kind === "species" && r.basinsDoc && mayBeUS(r.row?.bbox) && hucShared && Array.isArray(hucShared.levels)
      && hucShared.levels.map(Number).includes(Number(r.basinsDoc.level || 6))) {
    // 2026-12-13: HUC-8 column for US basins in the species report
    const lv = String(r.basinsDoc.level || 6).padStart(2, "0");
    const [cw, units] = await Promise.all([hucFile(`l${lv}.json`), hucFile("units.json")]);
    r.hucDocs = cw && units ? { cw, units } : null;
  }
  if (r.kind === "basin" && !(r as any).connected) {
    reportProgress(12, "Checking the basins up- and downstream…");
    try { (r as any).connected = await computeConnected(String(r.props.hybas_id), r.level, String(r.shard?.hydrobasins?.main_bas || "")); } catch (_err) { (r as any).connected = null; }
  }
  if (r.kind === "basin") await Promise.all([state.pinned ? readFaunas() : null, reportLife(r)]);
  if (reportCancelled) return;
  const title = r.kind === "country" ? placeName(r.country.code, r.country.kind === "state")
    : r.kind === "countries" ? countriesReportTitle(r.codes, 3)
    : r.kind === "species" ? speciesTitle(r.row) : (r.props.basin_name || `Basin ${r.props.hybas_id}`);
  const shots = await captureReportMap(title, reportProgress);
  const mapImage = shots.main;
  if (reportCancelled) return;
  reportProgress(92, "Putting the report together…");
  const report = buildFullReport(mapImage);
  const tkey = traceKey();
  if (report && tkey) report.mapCaption = `${report.mapCaption || ""} ${tkey.caption}`.trim(); // 2026-12-15: the map shows it, so the caption says so
  if (report && shots.context) {
    report.contextImage = shots.context;
    report.contextCaption = r.kind === "species"
      ? "The same records in a wider view, about three times the width, with the same map layers."
      : "The same basin (orange outline) among its neighbors, at about four times the width, with the same map layers.";
  }
  if (!report) {
    closeReportProgress();
    if (status) status.textContent = "";
    return;
  }
  const kindLabel = report.kindLabel ? report.kindLabel : r.kind === "country" ? "Country report" : r.kind === "countries" ? "Countries report" : r.kind === "species" ? "Species report" : "Basin report";
  report.citation = citationText(state.manifest, `${kindLabel}: ${report.title}${state.dataset ? ` (${state.dataset.title})` : ""}`,
    report.link, report.generated);
  const alsoFrom = r.kind === "basin" && ((r as any).scope || "all") === "all" ? otherDownloads(r) : [];
  if (alsoFrom.length) report.citation += `\n${alsoFrom.join("\n")}`;
  report.citationFiles = citeFilesHtml(state.manifest, `${kindLabel}: ${report.title}${state.dataset ? ` (${state.dataset.title})` : ""}`,
    report.link, report.generated); // 2026-12-14
  closeReportProgress();
  showFullReport(report);
  if (status) status.textContent = mapImage ? "" : "The report has no map picture (the map was not ready).";
}

/** 2026-12-24: the finished report opens over the map, in the page itself: a new tab opened after the preparation was
 *  blocked by most browsers. "Open in a new tab" is one click away, where it is allowed. */
function showFullReport(report: any): void {
  getEl("full-report-view")?.remove();
  const back = document.activeElement as HTMLElement | null;
  const box = document.createElement("div");
  box.id = "full-report-view";
  box.className = "full-report-view";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", `Full report: ${report.title}`);
  box.innerHTML = `<div class="frv-bar"><strong>Full report</strong><span class="frv-title">${escapeHtml(report.title)}</span>
      <button type="button" class="btn btn-small btn-ghost" id="frv-tab">Open in a new tab</button>
      <button type="button" class="btn btn-small btn-primary" id="frv-close">Close</button></div>
    <iframe title="${escapeHtml(`Full report: ${report.title}`)}"></iframe>`;
  document.body.appendChild(box);
  const close = () => { box.remove(); document.removeEventListener("keydown", onKey, true); back?.focus?.({ preventScroll: true }); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation(); // the drawer under it stays open
    close();
  };
  document.addEventListener("keydown", onKey, true);
  const frame: any = box.querySelector("iframe");
  fillReportWindow(frame.contentWindow, report);
  frame.contentWindow.document.querySelectorAll("a[href]").forEach((a: any) => { if (!String(a.getAttribute("href")).startsWith("#")) { a.target = "_blank"; a.rel = "noopener"; } });
  frame.contentWindow.addEventListener("keydown", onKey);
  getEl("frv-close")?.addEventListener("click", close);
  getEl("frv-tab")?.addEventListener("click", () => {
    const w = window.open("", "_blank");
    if (w) { fillReportWindow(w, report); close(); }
    else { const b = getEl("frv-tab"); if (b) b.textContent = "Your browser blocked the new tab"; }
  });
  getEl("frv-close")?.focus();
}

function fillReportWindow(w: any, report: any): void {
  const html = fullReportHtml(report);
  w.document.open();
  w.document.write(html);
  w.document.close();
  const slug = reportSlug(report.title, report.generated);
  const d = w.document;
  d.getElementById("fr-print")?.addEventListener("click", () => w.print());
  d.getElementById("fr-png")?.addEventListener("click", () => {
    const a = d.createElement("a");
    a.href = report.mapImage;
    a.download = `${slug}-map.png`;
    d.body.appendChild(a);
    a.click();
    a.remove();
  });
  d.getElementById("fr-html")?.addEventListener("click", () => {
    const blob = new Blob([fullReportHtml({ ...report, includeAppendix: Boolean((d.getElementById("fr-appendix") as any)?.checked) })], { type: "text/html;charset=utf-8" });
    const a = d.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${slug}.html`;
    d.body.appendChild(a);
    a.click();
    a.remove();
  });
  d.getElementById("fr-cite")?.addEventListener("click", async () => {
    const st = d.getElementById("fr-cite-status");
    let ok = false;
    try { await w.navigator.clipboard.writeText(report.citation || ""); ok = true; } catch (_err) { ok = false; }
    if (st) st.textContent = ok ? " Copied." : " Select the citation under Sources to copy it.";
  });
  d.getElementById("fr-appendix")?.addEventListener("change", (e: any) => {
    const body = d.getElementById("fr-appendix-body");
    if (body) body.style.display = e.target.checked ? "" : "none";
  });
}

/** ?report=basin&level=06&basin=<HYBAS_ID>&shard=<path> or ?report=country&country=XX opens that report. */
async function openReportFromLink(): Promise<boolean> {
  const link = parseReportLink(window.location.search);
  const manifest: any = state.manifest;
  if (!link || !manifest) return false;
  if (link.kind === "country") {
    await state.countriesReady;
    if (!state.countries) return false;
    openCountryReport(link.id);
    return true;
  }
  if ((link.kind as string) === "maps") {
    openMapsOverview();
    return true;
  }
  if (link.kind === "countries") {
    await state.countriesReady;
    if (!state.countries) return false;
    openCountriesReport(parseCountryCodes(link.id));
    return Boolean(state.report);
  }
  if (link.kind === "species") {
    if (speciesLinkPlan && speciesLinkPlan.missing && speciesLinkPlan.key === link.id) {
      const known = speciesLinkPlan.name ? null : await loadFishNames(); // 2026-12-31: the name, not "6K72F"
      state.report = { kind: "nospecies", key: link.id, name: speciesLinkPlan.name || String(known?.species?.[link.id]?.[0] || "") } as any;
      openReportDrawer();
      return true;
    }
    // The species list arrives after the map: wait for it (up to 15 s).
    for (let i = 0; i < 60 && !state.rowByKey.has(link.id); i++) await new Promise((res) => setTimeout(res, 250));
    const row = state.rowByKey.get(link.id);
    if (!row) return false;
    openSpeciesReport(row, Boolean(state.initialView.camera));
    const part = new URLSearchParams(PAGE_SEARCH).get("part"); // 2026-12-26: straight to one section
    if (part === "habitat" || part === "with") showReportPart(`sr-${part}`);
    return true;
  }
  try {
    const url = resolveDataUrl(state.publicDataUrl, `/releases/${manifest.current_version}/${link.shard}`);
    const doc = await fetchJsonWithTimeout(url, 8000);
    const shard: any = shardEntry(doc, link.id);
    if (!shard || !shard.basin) return false;
    const level = state.levels.some((l) => l.key === link.level) ? link.level : (state.levels.find((l) => l.primary)?.key ?? "06");
    await loadAndRenderBasinShard({ ...shard.basin, shard_path: link.shard } as any, level);
    if (state.report) openReportDrawer();
    const bb = shard.bbox;
    if (!state.initialView.camera && state.mapInstance && Array.isArray(bb)) state.mapInstance.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: 48, duration: 0 });
    return true;
  } catch (_err) {
    return false;
  }
}

// --- Stage 13 part 2: record filters ------------------------------------------------------------------

function renderRecordFilters(): void {
  const f = state.recordFilters;
  const box = getEl("record-filter-body");
  if (!box) return;
  box.innerHTML = `
    <fieldset class="rf-group"><legend>Kind of record</legend>
      ${BASIS_OPTIONS.map((b) => `<label class="rf-check"><input type="checkbox" data-basis="${b.code}"${!f.basis.length || f.basis.includes(b.code) ? " checked" : ""} /> ${escapeHtml(b.label)}</label>`).join("")}
    </fieldset>
    <label for="rf-institution">Institution code</label>
    <input id="rf-institution" type="text" list="rf-institutions" maxlength="60" placeholder="e.g. AMNH, iNaturalist" value="${escapeHtml(f.institution)}" />
    <datalist id="rf-institutions"></datalist>
    <fieldset class="rf-group"><legend>License</legend>
      ${LICENCE_OPTIONS.map((l) => `<label class="rf-check"><input type="checkbox" data-licence="${l.code}"${!f.licences.length || f.licences.includes(l.code) ? " checked" : ""} /> ${escapeHtml(l.label)}</label>`).join("")}
    </fieldset>
    <label class="rf-check"><input id="rf-undated" type="checkbox"${f.hideUndated ? " checked" : ""} /> Hide undated records</label>
    ${farFieldAvailable() ? `<label class="rf-check"><input id="rf-far" type="checkbox"${f.showFar ? " checked" : ""} /> <span>Show records far from their species' other records <small class="muted">(hidden by default: often aquarium specimens or coordinate errors)</small></span></label>` : ""}
    ${photoFieldAvailable() ? `<label class="rf-check"><input id="rf-photos" type="checkbox"${f.photosOnly ? " checked" : ""} /> <span>Only records with photos <small class="muted">(photos open with each record, under their own license)</small></span></label>` : ""}
    ${recordFieldsAvailable() ? `
    <fieldset class="rf-group"><legend>Native or introduced (as the publisher states it)</legend>
      ${ESTABLISHMENT_OPTIONS.map((o) => `<label class="rf-check"><input type="checkbox" data-est="${o.code}"${!f.establishment.length || f.establishment.includes(o.code) ? " checked" : ""} /> ${escapeHtml(o.label)}</label>`).join("")}
    </fieldset>
    <label class="rf-check"><input id="rf-types" type="checkbox"${f.typesOnly ? " checked" : ""} /> <span>Type specimens only <small class="muted">(drawn with a brown ring)</small></span></label>
    <label for="rf-collector">Collector or observer (part of the name)</label>
    <input id="rf-collector" type="text" maxlength="60" placeholder="e.g. Myers" value="${escapeHtml(f.collector)}" />
    <label for="rf-confidence">Confidence <button type="button" class="link-btn" id="rf-conf-about" aria-expanded="false">what is this?</button></label>
    <select id="rf-confidence">
      <option value=""${!f.minConfidence ? " selected" : ""}>Any</option>
      <option value="medium"${f.minConfidence === "medium" ? " selected" : ""}>Medium or high</option>
      <option value="high"${f.minConfidence === "high" ? " selected" : ""}>High only</option>
    </select>
    <p id="rf-conf-text" class="muted-note hidden">${escapeHtml(CONFIDENCE_ABOUT)}</p>
    <fieldset class="rf-group"><legend>Data checks</legend>
      <label class="rf-check"><input id="rf-dateflags" type="checkbox"${f.hideDateFlags ? " checked" : ""} /> Hide records with flagged dates (invalid, unlikely, or a placeholder year such as 1800)</label>
      <label class="rf-check"><input id="rf-nameflags" type="checkbox"${f.hideNameFlags ? " checked" : ""} /> Hide fuzzy or higher-rank name matches</label>
      <label for="rf-uncertainty">Location uncertainty</label>
      <select id="rf-uncertainty">${UNCERTAINTY_OPTIONS.map((m) => `<option value="${m}"${f.maxUncertainty === m ? " selected" : ""}>${m === 0 ? "Any" : `At most ${m >= 1000 ? `${m / 1000} km` : `${m} m`}`}</option>`).join("")}</select>
      <small class="muted-note">Records without a stated uncertainty are kept.</small>
    </fieldset>` : `<p class="muted-note">Filters for native or introduced, collector, type specimens and GBIF data checks arrive with the next data release of this dataset.</p>`}
    <div class="btn-row"><button id="rf-reset" class="btn btn-small btn-ghost" type="button">Reset record filters</button></div>
    <p class="muted-note">Filters apply to individual GBIF records, which show from zoom ${escapeHtml((state.manifest?.layers.occurrence_bins_max_zoom ?? 8) + 1)}. Record counts per basin, basin colors and reports still count all records. Records at one spot are drawn as one dot and filtered by that dot's record.</p>`;
  const summary = getEl("record-filter-summary");
  if (summary) summary.textContent = filtersActive(f) ? ` (${describeFilters(f).replace("GBIF records: ", "")})` : "";
  box.querySelectorAll("input[data-basis]").forEach((inp: any) => inp.addEventListener("change", () => readRecordFilters()));
  box.querySelectorAll("input[data-licence]").forEach((inp: any) => inp.addEventListener("change", () => readRecordFilters()));
  getEl("rf-undated")?.addEventListener("change", () => readRecordFilters());
  box.querySelectorAll("input[data-est]").forEach((inp: any) => inp.addEventListener("change", () => readRecordFilters()));
  for (const id of ["rf-types", "rf-dateflags", "rf-nameflags", "rf-uncertainty", "rf-collector", "rf-photos", "rf-confidence"]) getEl(id)?.addEventListener("change", () => readRecordFilters());
  getEl("rf-conf-about")?.addEventListener("click", (e: any) => {
    const t = getEl("rf-conf-text");
    const open = Boolean(t && t.classList.toggle("hidden") === false);
    e.target.setAttribute("aria-expanded", String(open));
  });
  const inst = getEl("rf-institution");
  inst?.addEventListener("change", () => readRecordFilters());
  inst?.addEventListener("focus", () => suggestInstitutions());
  getEl("rf-reset")?.addEventListener("click", () => {
    state.recordFilters = emptyFilters();
    renderRecordFilters();
    syncMapFiltersAndLayers();
  });
}

/** True when this release's record tiles say which records have photos (builds from 2026-12-11). */
/** 2026-12-12: the release flags records far from their species' other records (far_records.py). */
function farFieldAvailable(): boolean {
  const f: any = state.manifest ? (state.manifest.layers as any).occurrence_point_fields : null;
  return Array.isArray(f) && f.includes("far");
}

/** Show or hide flagged far-off records (Provenance card button and filter panel stay in step). */
function setShowFar(show: boolean): void {
  state.recordFilters = { ...state.recordFilters, showFar: show };
  const cb: any = getEl("rf-far");
  if (cb) cb.checked = show;
  const line = document.querySelector(".far-prov");
  if (line && state.manifest) {
    line.outerHTML = farProvenanceHtml((state.manifest as any).counts, show, escapeHtml);
    getEl("far-toggle")?.addEventListener("click", () => setShowFar(!state.recordFilters.showFar));
  }
  syncMapFiltersAndLayers();
  scheduleUrlSync();
}

function photoFieldAvailable(): boolean {
  const f: any = state.manifest ? (state.manifest.layers as any).occurrence_point_fields : null;
  return Array.isArray(f) && f.includes("photo");
}

/** True when this release's record tiles carry the part-3 fields (establishment, type status, collector, flags). */
function recordFieldsAvailable(): boolean {
  const f: any = state.manifest ? (state.manifest.layers as any).occurrence_point_fields : null;
  return Array.isArray(f) && f.includes("establishmentMeans");
}

function readRecordFilters(): void {
  const box = getEl("record-filter-body");
  if (!box) return;
  const basisAll = [...box.querySelectorAll("input[data-basis]")] as any[];
  const basisOn = basisAll.filter((i) => i.checked).map((i) => i.dataset.basis);
  const licAll = [...box.querySelectorAll("input[data-licence]")] as any[];
  const licOn = licAll.filter((i) => i.checked).map((i) => i.dataset.licence);
  state.recordFilters = {
    // All ticked means no filter; none ticked would hide everything, so it also means no filter.
    basis: basisOn.length === basisAll.length || !basisOn.length ? [] : basisOn,
    institution: String(getEl("rf-institution")?.value || "").trim().slice(0, 60),
    licences: licOn.length === licAll.length || !licOn.length ? [] : licOn,
    hideUndated: Boolean(getEl("rf-undated")?.checked),
    establishment: (() => {
      const all = [...box.querySelectorAll("input[data-est]")] as any[];
      const on = all.filter((i) => i.checked).map((i) => i.dataset.est);
      return on.length === all.length || !on.length ? [] : on;
    })(),
    typesOnly: Boolean(getEl("rf-types")?.checked),
    collector: String(getEl("rf-collector")?.value || "").trim().slice(0, 60),
    hideDateFlags: Boolean(getEl("rf-dateflags")?.checked),
    hideNameFlags: Boolean(getEl("rf-nameflags")?.checked),
    maxUncertainty: Number(getEl("rf-uncertainty")?.value || 0),
    photosOnly: Boolean(getEl("rf-photos")?.checked),
    showFar: Boolean(getEl("rf-far")?.checked),
    minConfidence: String(getEl("rf-confidence")?.value || ""),
  };
  const summary = getEl("record-filter-summary");
  if (summary) summary.textContent = filtersActive(state.recordFilters) ? ` (${describeFilters(state.recordFilters).replace("GBIF records: ", "")})` : "";
  syncMapFiltersAndLayers();
}

/** Institution codes of the records drawn in the current view, as suggestions. */
function suggestInstitutions(): void {
  const map = state.mapInstance;
  const list = getEl("rf-institutions");
  if (!state.usingMapLibre || !map || !list) return;
  const seen = new Map<string, number>();
  try {
    const layers = state.mapLayerIds.occurrences.filter((id: string) => map.getLayer(id));
    for (const f of map.queryRenderedFeatures({ layers })) {
      const c = String((f.properties || {}).institutionCode || "").trim();
      if (c) seen.set(c, (seen.get(c) || 0) + 1);
    }
  } catch (_err) {
    return;
  }
  list.innerHTML = [...seen.entries()].sort((a, b) => b[1] - a[1]).slice(0, 60)
    .map(([c]) => `<option value="${escapeHtml(c)}"></option>`).join("");
}

function bindStage10Controls(): void {
  window.addEventListener("resize", () => { placeDrawersUnderHeader(); fitKeys(); });
  getEl("report-full")?.addEventListener("click", () => {
    openFullReport().catch(() => undefined);
  });
  getEl("report-copy-link")?.addEventListener("click", async () => {
    const link = reportPageLink();
    const status = getEl("report-full-status");
    try {
      await navigator.clipboard.writeText(link);
      if (status) status.textContent = "Link copied.";
    } catch (_err) {
      if (status) status.textContent = link;
    }
  });
  getEl("report-close")?.addEventListener("click", () => closeReportDrawer());
  getEl("report-print")?.addEventListener("click", () => {
    document.body.classList.add("printing-report");
    window.print();
    setTimeout(() => document.body.classList.remove("printing-report"), 500);
  });
  getEl("btn-export")?.addEventListener("click", () => openExportModal());
  getEl("export-cancel")?.addEventListener("click", () => closeExportModal());
  initLocalities(); // Stage 17: "Your localities" panel
  getEl("btn-share-view")?.addEventListener("click", () => openShareModal());
  getEl("share-close")?.addEventListener("click", () => closeShareModal());
  getEl("share-modal")?.addEventListener("click", (e: any) => {
    if (e.target && e.target.id === "share-modal") closeShareModal();
  });
  getEl("share-copy-link")?.addEventListener("click", () => {
    void copyFrom("share-link", "Link copied.");
  });
  getEl("share-copy-embed")?.addEventListener("click", () => {
    void copyFrom("share-embed-code", sharePlatform === "phpbb" ? "BBCode copied: paste it into a post (the board needs the basinmap BBCodes once)." : sharePlatform === "wordpress" ? "Shortcode copied: paste it into a WordPress page or post."
      : sharePlatform === "site" ? "Address copied: paste it into your site builder's embed element." : "Embed code copied: paste it into your page's HTML.");
  });
  getEl("share-embed-height")?.addEventListener("change", () => refreshEmbedCode());
  document.querySelectorAll('input[name="share-layout"]').forEach((r: any) => r.addEventListener("change", () => refreshEmbedCode()));
  getEl("share-embed-controls")?.addEventListener("change", () => refreshEmbedCode()); // 2026-12-13
  getEl("share-embed-caption")?.addEventListener("input", () => refreshEmbedCode()); // 2026-12-13
  getEl("share-embed-tour")?.addEventListener("change", () => refreshEmbedCode()); // 2026-12-13
  document.querySelectorAll("[data-platform]").forEach((b: any) => b.addEventListener("click", () => {
    sharePlatform = b.getAttribute("data-platform") || "html";
    const status = getEl("share-status");
    if (status) status.textContent = "";
    refreshEmbedCode();
  }));
  getEl("btn-tour")?.addEventListener("click", () => { (getEl("tools-dialog") as any)?.close(); closeQuestion(); startTour(); });
  getEl("btn-fit")?.addEventListener("click", () => fitRecords()); // 2026-12-13
  setupPhoneLayout(); // 2026-12-15
  watchDrawers(); // 2026-12-24
  getEl("data-sources")?.addEventListener("click", (e: any) => {
    e.preventDefault();
    closeDataStatus();
    const layers: any = getEl("btn-go-layers");
    if (layers && layers.offsetParent) layers.click(); // phones: the panel slides over the map
    else revealPanel("left");
    setTimeout(() => getEl("provenance-card")?.scrollIntoView({ block: "start", behavior: "smooth" }), 350);
  }); // 2026-12-24
  document.addEventListener("pointerdown", (e: any) => { for (const id of ["data-status", "killi-menu"]) { const box: any = getEl(id); if (box?.open && !box.contains(e.target)) box.open = false; } });
  initGlobalSearch(); // 2026-12-15
  getEl("btn-species-view")?.addEventListener("click", () => void openViewSpecies()); // 2026-12-13
  getEl("records-away")?.addEventListener("click", () => fitRecords());
  getEl("export-map-title")?.addEventListener("input", () => refreshExportDescription());
  watchLegendHeight();
  getEl("export-copy-description")?.addEventListener("click", () => {
    const box = getEl("export-description");
    if (!box) return;
    const status = getEl("export-status");
    navigator.clipboard.writeText(box.value).then(
      () => { if (status) status.textContent = "Description copied: paste it as the image's alt text."; },
      () => { box.select(); if (status) status.textContent = "Select the description and copy it."; },
    );
  });
  // 2026-12-22: off at first (a second file makes Chrome ask about "multiple files"); a visitor's own choice is kept
  const saveTxt: any = getEl("export-save-description");
  if (saveTxt) {
    try { saveTxt.checked = window.localStorage.getItem("bm.exportTxt") === "1"; } catch (_err) { /* private mode */ }
    saveTxt.addEventListener("change", () => {
      try { window.localStorage.setItem("bm.exportTxt", saveTxt.checked ? "1" : "0"); } catch (_err) { /* private mode */ }
    });
  }
  getEl("export-size")?.addEventListener("change", (e: any) => {
    const pdf = document.querySelector('input[name="export-format"][value="pdf"]') as any;
    if (pdf && e.target.value !== "screen" && pdf.checked) {
      const png = document.querySelector('input[name="export-format"][value="png"]') as any;
      if (png) png.checked = true;
    }
  });
  getEl("export-form")?.addEventListener("submit", (e: any) => {
    e.preventDefault();
    exportMap();
  });
  document.addEventListener("keydown", (e: any) => {
    if (e.key !== "Escape") return;
    if (!getEl("export-modal")?.classList.contains("hidden")) closeExportModal();
    else if (!getEl("share-modal")?.classList.contains("hidden")) closeShareModal();
    else if (checklistOpen()) closeChecklist();
    else if (closeDataStatus()) return; // 2026-12-24
    else if (!getEl("report-drawer")?.classList.contains("hidden")) closeReportDrawer();
    else if (!getEl("loc-drawer")?.classList.contains("hidden")) { getEl("loc-close")?.click(); getEl("btn-tools")?.focus(); } // 2026-12-24: the list stays as it was
    // 2026-12-19: in an embed, Escape closes the Details panel like its Close button
    else if (embedMode && document.body.classList.contains("embed-details")) {
      (document.querySelector('.embed-details-head [data-ed="close"]') as HTMLElement | null)?.click();
    }
  });
}

/** 2026-12-13: the record's species row in this map (by species key, else by name), or null. */
function occurrenceRow(props: any): any {
  const sk = props && props.speciesKey ? String(props.speciesKey) : "";
  if (sk && state.rowByKey.has(sk)) return state.rowByKey.get(sk);
  const sci = String((props && props.scientificName) || "");
  if (!sci) return null;
  return state.speciesRows.find((r: any) => r && r.name && (sci === r.name || sci.startsWith(`${r.name} `))) || null;
}

/** 2026-12-13: the record's species name as a link to its species page (in place, embeds too since 2026-12-18), with a button. */
function occSpeciesHeadingHtml(props: any): string {
  const name = `<strong><em>${escapeHtml(props.scientificName)}</em></strong>`;
  const row = occurrenceRow(props);
  if (!row) return `<p style="margin:0.35rem 0;">${name}</p>`;
  // 2026-12-18: embeds too open the species page in place (the frame), not a new tab
  return `<p class="occ-species-head"><a href="#" data-occ-species="${escapeHtml(String(row.key))}" title="Open the species page">${name}</a>`
    + ` <button type="button" class="btn btn-small" data-occ-species="${escapeHtml(String(row.key))}">Species page</button></p>`;
}

/** On a record that a dataset put in the middle of its country (guessedplaces.ts). */
function guessedRecordHtml(props: any): string {
  const at: any = state.lastPointLngLat, code = Array.isArray(at) ? isGuessedPlace(props, Number(at[0]), Number(at[1])) : "";
  return code ? `<p class="far-note"><strong>Not found at this spot.</strong> Its source knows only the country, so the record was put in the middle of ${escapeHtml(countryName(code, navigator.language || "en"))}. It is not counted in this river basin.</p>` : "";
}

function renderOccurrenceDetails(props: OccurrenceProperties, isProvisional: boolean): void {
  const el = getEl("occurrence-details");
  if (!el) return;
  if (!embedMode) revealPanel("right");

  const badge = isProvisional
    ? `<span class="provisional-badge">Approved Local Observation (Pending GBIF Indexing)</span>`
    : `<span class="snapshot-badge">GBIF Snapshot (${escapeHtml(state.manifest?.current_version || "")})</span>`;

  el.innerHTML = `
    <div style="margin-bottom:0.5rem;">${badge}</div>
    ${occSpeciesHeadingHtml(props)}
    <div class="muted-note">
      ${Number((props as any).count || 1) > 1 ? `<div><strong>${escapeHtml((props as any).count)} records at this location</strong> (showing one)</div>` : ""}
      <div><strong>occurrenceID:</strong> <code>${escapeHtml(props.occurrenceID)}</code></div>
      ${props.gbifID ? `<div><a href="https://www.gbif.org/occurrence/${escapeHtml(props.gbifID)}" target="_blank" rel="noopener noreferrer">View on GBIF</a></div>` : ""}
      <div><strong>Event Date:</strong> ${escapeHtml(props.eventDate)}</div>
      <div><strong>Basis of Record:</strong> ${escapeHtml(props.basisOfRecord)}</div>
      <div><strong>Institution:</strong> ${escapeHtml(props.institutionCode || "Community contributor")}</div>
      <div><strong>Basin ID:</strong> <code>${escapeHtml(props.hybas_id || "—")}</code></div>
      <div><strong>License:</strong> ${escapeHtml(props.license)}</div>
      ${(props as any).typeStatus ? `<div><strong>Type status:</strong> ${escapeHtml((props as any).typeStatus)}</div>` : ""}
      ${(props as any).establishmentMeans ? `<div><strong>Native or introduced:</strong> ${escapeHtml((props as any).establishmentMeans)} <span class="muted">(as the publisher states it)</span></div>` : ""}
      ${(props as any).recordedBy ? `<div><strong>Recorded by:</strong> ${escapeHtml((props as any).recordedBy)}</div>` : ""}
      ${(props as any).coordinateUncertaintyInMeters ? `<div><strong>Location uncertainty:</strong> ${escapeHtml(Number((props as any).coordinateUncertaintyInMeters).toLocaleString("en-US"))} m</div>` : ""}
      ${(props as any).snap_m ? `<div><strong>Outside basin polygons:</strong> assigned to the nearest basin, ${escapeHtml(Number((props as any).snap_m).toLocaleString("en-US"))} m away</div>` : ""}
      ${(props as any).issues ? `<div><strong>GBIF data checks:</strong> ${escapeHtml(issueText((props as any).issues))}</div>` : ""}
      ${!isProvisional && recordFieldsAvailable() ? confidenceLineHtml(props) : ""}
      ${!isProvisional ? guessedRecordHtml(props) : ""}
      ${!isProvisional ? farNoteHtml((props as any).far, escapeHtml) : ""}
      <div id="occ-spring"></div>
      ${!isProvisional && (props as any).hybas_id && (state.manifest?.layers as any)?.species_basins ? `<div id="occ-range"><button type="button" class="link-btn" id="occ-range-check">How often is this species recorded in this basin?</button></div>` : ""}
      <div id="occ-elevation" aria-live="polite"></div>
    </div>
    ${!isProvisional && props.gbifID ? `<div id="occ-photos" class="photo-block" aria-live="polite"></div>` : ""}
  `;
  showPointElevation();
  if (!isProvisional && props.gbifID) {
    void loadRecordPhotos(String(props.gbifID),
      String((state.rowByKey.get(String((props as any).speciesKey)) || {}).name || props.scientificName || ""));
  }
  getEl("occ-range-check")?.addEventListener("click", () => void showRecordRange(props));
  if (!isProvisional) void fillRecordSpring(props); // 2026-12-15
  el.querySelectorAll("[data-occ-species]").forEach((b: any) => b.addEventListener("click", (ev: any) => { // 2026-12-13
    ev.preventDefault();
    const row = state.rowByKey.get(String(b.getAttribute("data-occ-species")));
    if (row) openSpeciesReport(row, true);
  }));
}

function confidenceLineHtml(props: any): string {
  const c = confidenceOf(props);
  return `<div class="conf-line"><strong>Confidence:</strong> ${confidenceBadgeHtml(c, escapeHtml)}
    <span class="muted">${escapeHtml(c.reasons.length ? c.reasons.join("; ") : "no issues in its location, name or date fields")}</span>
    <span class="muted" title="${escapeHtml(CONFIDENCE_ABOUT)}">ⓘ</span></div>`;
}

/** How this record's basin compares with the species' other basins (a hint for odd records, not a verdict). */
async function showRecordRange(props: any): Promise<void> {
  const box = getEl("occ-range");
  if (!box) return;
  box.innerHTML = `<span class="muted-note">Loading this map's species-by-basin table…</span>`;
  let doc: any = null;
  try {
    doc = await ensureSpeciesBasins();
  } catch (_err) {
    doc = null;
  }
  if (getEl("occ-range") !== box) return;
  const rows: any[] = doc && doc.species && props.speciesKey !== undefined ? doc.species[String(props.speciesKey)] || [] : [];
  const lvl = String(doc && doc.level ? doc.level : 6).padStart(2, "0");
  // Record tiles carry the primary-level basin; species_basins is at the same (primary) level.
  const here = rows.find((b) => String(b[0]) === String(props.hybas_id));
  if (!rows.length || !here) {
    box.innerHTML = `<span class="muted-note">No basin table entry for this species and basin.</span>`;
    return;
  }
  const total = rows.reduce((s, b) => s + (Number(b[2]) || 0), 0);
  const few = Number(here[2]) <= 2 && rows.length >= 5;
  box.innerHTML = `<span class="muted-note">${escapeHtml(Number(here[2]).toLocaleString("en-US"))} of the species' ${escapeHtml(total.toLocaleString("en-US"))} records in this map are in this basin
    (one of ${escapeHtml(rows.length.toLocaleString("en-US"))} basins at ${escapeHtml(levelLabel(Number(lvl)).toLowerCase())}); first recorded here in ${escapeHtml(here[1] || "an unknown year")}.
    ${few ? "<strong>Few records here compared with its other basins:</strong> worth a check (it may be a stray record, an introduction, or simply little survey work)." : ""}</span>`;
}

// --- 2026-12-11: photos from GBIF records, each with its own licence and credit --------------------

const photoCache = new Map<string, any>();

async function gbifJson(url: string): Promise<any> {
  if (photoCache.has(url)) return photoCache.get(url);
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`GBIF ${res.status}`);
  const json = await res.json();
  if (photoCache.size > 200) photoCache.clear();
  photoCache.set(url, json);
  return json;
}

const PHOTO_NOTE = `Photos belong to their creators and publishers and are shown under each photo's own license, through GBIF.
  Photos whose license does not allow showing them here are linked instead.`;

function photoListHtml(items: any[]): string {
  return `<ul class="photo-grid">${items.map((p) => photoHtml(p)).join("")}</ul>`;
}

/** 2026-12-12: a click on a shown thumbnail opens the full-screen viewer on that list (photoviewer.ts);
 * Ctrl/Cmd/Shift-click and middle-click still open the photo's source page. */
function bindPhotoViewer(box: any, items: any[], title: string): void {
  const shown = items.filter((p: any) => p && p.show);
  // the link around each thumbnail only: the caption's licence and source links keep going to their pages
  box.querySelectorAll(".photo-item figure > a").forEach((a: any, k: number) => {
    if (!shown[k]) return;
    a.setAttribute("aria-label", `Open photo ${k + 1} of ${shown.length} full screen`);
    a.addEventListener("click", (e: any) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || (e.button !== undefined && e.button !== 0)) return;
      if (a.classList.contains("photo-fallback")) return; // GBIF could not serve it: go to the source
      e.preventDefault();
      openPhotoViewer(shown, k, [title], a);
    });
  });
}

/** A thumbnail GBIF cannot serve becomes a plain link to the photo's source. */
function guardPhotoImages(box: any): void {
  box.querySelectorAll(".photo-item img").forEach((img: any) => {
    img.addEventListener("error", () => {
      const a = img.parentElement;
      if (!a) return;
      a.textContent = "Photo (preview unavailable): open at its source";
      a.classList.add("photo-fallback");
    }, { once: true });
  });
}

async function loadRecordPhotos(gbifID: string, title = ""): Promise<void> {
  const box = getEl("occ-photos");
  if (!box || !/^\d{1,12}$/.test(gbifID)) return;
  try {
    const occ = await gbifJson(`https://api.gbif.org/v1/occurrence/${gbifID}`);
    if (getEl("occ-photos") !== box) return; // another record was opened meanwhile
    const photos = photosFromOccurrence(occ, photoEmbedRule());
    if (!photos.length) {
      box.innerHTML = "";
      return;
    }
    box.innerHTML = `<h3 class="photo-head">Photos with this record</h3>${photoListHtml(photos.slice(0, 6))}
      ${photos.length > 6 ? `<p class="muted-note"><a href="https://www.gbif.org/occurrence/${escapeHtml(gbifID)}" target="_blank" rel="noopener noreferrer">${photos.length - 6} more on GBIF</a></p>` : ""}
      <p class="muted-note photo-note">${PHOTO_NOTE}</p>`;
    guardPhotoImages(box);
    bindPhotoViewer(box, photos.slice(0, 6), title);
  } catch (_err) {
    box.innerHTML = "";
  }
}

/** 2026-12-24: one photo at the top of a species' panel or page, leading to the others below; a quiet line without one. */
function fillHero(id: string, photo: any, boxId: string): void {
  const el = id ? getEl(id) : null;
  if (!el) return;
  const none = `<p class="muted-note species-hero-none">No photo with an open license on GBIF yet.</p>`;
  el.innerHTML = photo ? heroHtml(photo) : none;
  el.querySelector("img")?.addEventListener("error", () => { el.innerHTML = ""; }, { once: true });
  el.querySelector("[data-hero]")?.addEventListener("click", (e: any) => { e.preventDefault(); const more = getEl(boxId); if (more) scrollWithin(more); });
}

/** Recent photos of one species on GBIF (live, not limited to this map's snapshot). */
async function loadSpeciesPhotos(row: any, boxId = "species-photos", heroId = ""): Promise<void> {
  const box = getEl(boxId);
  if (!box || !row || !row.name) return;
  const byKey = state.keyType !== "col" && /^\d{1,10}$/.test(String(row.key));
  const q = byKey ? `taxonKey=${encodeURIComponent(String(row.key))}` : `scientificName=${encodeURIComponent(String(row.name))}`;
  try {
    const json = await gbifJson(`https://api.gbif.org/v1/occurrence/search?mediaType=StillImage&limit=24&${q}`);
    if (getEl(boxId) !== box) return;
    let usable = photosFromSearch(json, photoEmbedRule(), 24).filter((ph) => !ph.document);
    if (!usable.length && Number(json && json.count) > 24) { // 2026-12-31: none among the first ones: ask for records under a free license
      const free = await gbifJson(`https://api.gbif.org/v1/occurrence/search?mediaType=StillImage&license=CC0_1_0&license=CC_BY_4_0&limit=24&${q}`).catch(() => null);
      if (getEl(boxId) !== box) return;
      usable = photosFromSearch(free, photoEmbedRule(), 24).filter((ph) => !ph.document);
    }
    const photos = usable.slice(0, 6);
    let hero = heroPhoto(usable);
    fillHero(heroId, hero, boxId);
    if (heroId && hero?.origin !== "Wild specimen" && Number(json && json.count) > 24) { // museum specimens came first: ask for sightings
      const seen = heroPhoto(photosFromSearch(await gbifJson(`https://api.gbif.org/v1/occurrence/search?mediaType=StillImage&basisOfRecord=HUMAN_OBSERVATION&limit=24&${q}`).catch(() => null), photoEmbedRule(), 24));
      if (getEl(boxId) !== box) return;
      if (seen) fillHero(heroId, hero = seen, boxId);
    }
    const total = Number(json && json.count) || 0;
    const gallery = byKey ? `https://www.gbif.org/occurrence/gallery?taxon_key=${encodeURIComponent(String(row.key))}` : "";
    if (!photos.length) {
      box.innerHTML = total ? `<p class="muted-note">${total.toLocaleString("en-US")} records of this species on GBIF have photos, but we found none of the animal that its license allows us to show here.
        ${gallery ? `<a href="${gallery}" target="_blank" rel="noopener noreferrer">See them on GBIF</a>` : ""}</p>` : "";
      return;
    }
    box.innerHTML = `<h3 class="photo-head">Photos on GBIF</h3>${photoListHtml(photos)}
      <p class="muted-note photo-note">From the ${total.toLocaleString("en-US")} records of this species with photos on GBIF today (not only those in this map's snapshot).
      ${gallery ? `<a href="${gallery}" target="_blank" rel="noopener noreferrer">All photos on GBIF</a>.` : ""} ${PHOTO_NOTE}</p>`;
    guardPhotoImages(box);
    bindPhotoViewer(box, photos, String(row.name || ""));
  } catch (_err) {
    box.innerHTML = `<p class="muted-note">GBIF did not answer when we asked for photos. Open the page again in a moment.</p>`;
  }
}

function getBasinFillColor(props: BasinScalarProperties, metric: string, maxVal: number): string {
  const raw = Number((props as any)[metric] || 0);
  const ratio = maxVal > 0 ? Math.min(1, raw / maxVal) : 0;
  const stops = ["#d8f3dc", "#95d5b2", "#52b788", "#2d6a4f", "#1b4332"];
  const idx = Math.min(stops.length - 1, Math.floor(ratio * stops.length));
  return stops[idx];
}

function filterOccurrenceFeatures(features: GeoJsonFeature[]): GeoJsonFeature[] {
  return features.filter((feat) => {
    const p: any = feat.properties || {};
    const yr = Number(p.year || 0);
    if (yr && (yr < state.minYear || yr > state.maxYear)) {
      return false;
    }
    if (state.selectedSpecies && p.scientificName !== state.selectedSpecies) {
      return false;
    }
    return true;
  });
}

let simpleDrawn = ""; // what the simplified map shows
/** 2026-12-28: the simplified map of a full release: its basins with records of what is chosen, on the light terrain (simplemap.ts). */
async function renderSimpleMap(container: any): Promise<void> {
  const rows = state.selection ? selectedRows().filter((r) => !state.hiddenSpecies.has(r.key)) : [];
  const places = state.placeFilter ? state.placeFilter.codes : [];
  const size = [Math.max(320, container.clientWidth), Math.max(240, container.clientHeight)];
  const sig = JSON.stringify([state.dataset?.id, state.selection?.kind, state.selection?.label, rows.length, places, size]);
  if (sig === simpleDrawn) return;
  simpleDrawn = sig;
  const layer: any = (state.manifest!.layers as any).species_basins;
  const level = String(layer?.level || "").padStart(2, "0");
  try {
    const [simple, doc, net] = await Promise.all([import("./simplemap.js"), ensureSpeciesBasins().catch(() => null), layer ? loadNetwork(level, "").catch(() => null) : null]);
    if (sig !== simpleDrawn) return;
    const keys = state.selection ? rows.map((r) => String(r.key)) : Object.keys(doc?.species || {});
    const own: any = state.selection ? (state.selection as any).bbox : null;
    const box = places.length && state.placeFilter?.bbox ? state.placeFilter.bbox : state.selection ? speciesFitBox(rows, own) || wholeMapBox() : wholeMapBox();
    const basins = level === "06" ? simple.basinsWith(doc, keys) : [];
    await simple.drawSimpleMap(container, { box, places, basins, width: size[0], height: size[1],
      centre: (id: string) => { const b = net?.byId?.get(id); return b ? [Number(b.lon), Number(b.lat)] : null; },
      name: (id: string) => (basinNames ? nameOfBasin(basinNames, { hybas_id: id, pfaf_id: basinNames.world.get(id)?.pfaf || "" } as any)?.name || "" : "") }, () => sig === simpleDrawn);
    if (sig !== simpleDrawn) return;
    const what = state.selection ? state.selection.label : state.dataset?.title || "this map";
    const hud = getEl("hud-engine");
    if (hud) hud.innerHTML = `<strong>Simplified map: ${escapeHtml(what)}.</strong> ${basins.length ? `${basins.length.toLocaleString("en-US")} river basin${basins.length === 1 ? "" : "s"} with records; choose one to open its river page. ` : ""}The full map needs WebGL graphics, which this browser has switched off or lacks.`;
  } catch (_err) {
    if (sig === simpleDrawn) simpleDrawn = ""; // tried again at the next change
  }
}
let simpleTimer: any = null;
let simpleMode = false; // the full map could not start; before that is known nothing is drawn

function renderSvgMapFallback(): void {
  const container = getEl("svg-map-container");
  if (!container || !state.manifest) return;
  if (!state.basinsGeojson.length) { if (simpleMode && !embedMode) void renderSimpleMap(container); return; } // 2026-12-28: every release but the small demo

  const [minLon, minLat, maxLon, maxLat] = state.manifest.spatial_coverage.bbox;
  const padLon = (maxLon - minLon) * 0.08;
  const padLat = (maxLat - minLat) * 0.08;
  const x0 = minLon - padLon;
  const x1 = maxLon + padLon;
  const y0 = minLat - padLat;
  const y1 = maxLat + padLat;
  const width = 900;
  const height = 650;

  const projX = (lon: number) => ((lon - x0) / (x1 - x0)) * width;
  const projY = (lat: number) => height - ((lat - y0) / (y1 - y0)) * height;

  const maxMetricVal = Math.max(
    1,
    ...state.basinsGeojson.map((f) => Number((f.properties as any)[state.selectedMetric] || 0))
  );

  const basinPaths = state.showBasins
    ? state.basinsGeojson
        .map((feat, idx) => {
          const props = feat.properties as unknown as BasinScalarProperties;
          const rings: number[][][] =
            feat.geometry.type === "Polygon"
              ? (feat.geometry.coordinates as number[][][])
              : (feat.geometry.coordinates as number[][][][])[0];
          const d = rings
            .map((ring) =>
              ring
                .map(
                  (pt, ptIdx) =>
                    `${ptIdx === 0 ? "M" : "L"}${projX(pt[0]).toFixed(1)},${projY(pt[1]).toFixed(1)}`
                )
                .join(" ") + " Z"
            )
            .join(" ");
          const fill = getBasinFillColor(props, state.selectedMetric, maxMetricVal);
          return `<path class="svg-basin" data-basin-idx="${idx}" d="${d}" fill="${fill}" fill-opacity="0.82" stroke="#0b2538" stroke-width="1.5" style="cursor:pointer;" />`;
        })
        .join("")
    : "";

  const snapPoints = state.showOccurrences
    ? filterOccurrenceFeatures(state.snapshotOccurrences)
        .map((feat) => {
          const coords = feat.geometry.coordinates as number[];
          const cx = projX(coords[0]).toFixed(1);
          const cy = projY(coords[1]).toFixed(1);
          const occId = escapeHtml((feat.properties as any).occurrenceID);
          return `<circle class="svg-occ" data-occ-id="${occId}" data-provisional="false" cx="${cx}" cy="${cy}" r="4.5" fill="#0284c7" stroke="#ffffff" stroke-width="1.2" style="cursor:pointer;" />`;
        })
        .join("")
    : "";

  const approvedPoints = state.showApproved
    ? filterOccurrenceFeatures(state.approvedOccurrences)
        .map((feat) => {
          const coords = feat.geometry.coordinates as number[];
          const cx = projX(coords[0]).toFixed(1);
          const cy = projY(coords[1]).toFixed(1);
          const occId = escapeHtml((feat.properties as any).occurrenceID);
          return `<circle class="svg-occ" data-occ-id="${occId}" data-provisional="true" cx="${cx}" cy="${cy}" r="6" fill="#d97706" stroke="#ffffff" stroke-width="1.5" style="cursor:pointer;" />`;
        })
        .join("")
    : "";

  container.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style="background:#d9e8f2;">
      <g>${basinPaths}</g>
      <g>${snapPoints}</g>
      <g>${approvedPoints}</g>
    </svg>
  `;

  container.querySelectorAll(".svg-basin").forEach((el: Element) => {
    el.addEventListener("click", () => {
      const idx = Number(el.getAttribute("data-basin-idx"));
      const feat = state.basinsGeojson[idx];
      if (feat) {
        loadAndRenderBasinShard(feat.properties as unknown as BasinScalarProperties);
      }
    });
  });

  container.querySelectorAll(".svg-occ").forEach((el: Element) => {
    el.addEventListener("click", (evt: Event) => {
      evt.stopPropagation();
      const occId = el.getAttribute("data-occ-id");
      const isProv = el.getAttribute("data-provisional") === "true";
      const pool = isProv ? state.approvedOccurrences : state.snapshotOccurrences;
      const found = pool.find((f) => (f.properties as any).occurrenceID === occId);
      if (found) {
        renderOccurrenceDetails(found.properties as unknown as OccurrenceProperties, isProv);
      }
    });
  });
}

function initMapLibreIfAvailable(): boolean {
  const win: any = window;
  const maplibre = win.maplibregl;
  const pmtilesLib = win.pmtiles;
  const manifest = state.manifest;
  if (!maplibre || !pmtilesLib || !manifest) {
    return false;
  }

  try {
    const protocol = new pmtilesLib.Protocol();
    maplibre.addProtocol("pmtiles", protocol.tile);
    registerElevationProtocol(maplibre);

    const approvedUrl = resolveDataUrl(
      state.publicDataUrl,
      manifest.overlays.approved_observations.path
    );

    // One vector source per CDN-size partition (< 500 MB each, see release manifest).
    const sources: Record<string, any> = {};
    const rasterLayers: any[] = [];
    const basinLayers: any[] = [];
    const occLayers: any[] = [];
    const ids = { basinsFill: [] as string[], basinsOutline: [] as string[], occurrences: [] as string[], bins: [] as string[], letters: [] as string[], speciesBins: [] as string[], groupBins: [] as string[] };
    const speciesBinsSpec: any = (manifest.layers as any).species_bins;
    const groupBinsSpec: any = (manifest.layers as any).group_bins;
    const sourceSpec = (path: string, part: { min_zoom: number; max_zoom: number; bounds?: number[] }) => {
      const spec: any = {
        url: `pmtiles://${resolveDataUrl(state.publicDataUrl, path)}`,
        minzoom: part.min_zoom,
        maxzoom: part.max_zoom,
        attribution: basinCredit(manifest.attribution),
      };
      if (part.bounds) spec.bounds = part.bounds;
      return spec;
    };

    (manifest.layers.rasters || []).forEach((raster) => {
      layerPartitions(raster).forEach((part, i) => {
        const sid = `raster-${raster.id}-${i}`;
        sources[sid] = { type: "raster", tileSize: raster.tile_size || 256, ...sourceSpec(part.path, part), attribution: raster.attribution };
        rasterLayers.push({ id: `${sid}-layer`, type: "raster", source: sid, paint: { "raster-opacity": 0.55 } });
      });
    });

    // HydroBASINS levels (Stage 10): the primary level from layers.basins plus any extra levels
    // (3 and 8), each with its own fill/outline layers so they can switch by zoom.
    state.levels = basinLevels(manifest);
    state.levelLayers = {};
    state.partZoom = {};
    state.baseExclude = {};
    const base = manifestBase(manifest);
    state.levels.forEach((lvl) => {
      const entry = { fill: [] as string[], outline: [] as string[], base: [] as string[] };
      state.levelLayers[lvl.key] = entry;
      // 2026-12-14: a map on the shared base: the base's basins underneath, without the map's own (basemerge.ts);
      // nothing is drawn from the base until the map's list of basins has arrived (loadRecordBasins)
      const baseParts = base ? baseLevelParts(base, lvl.key) : [];
      const baseZooms = partZoomRanges(baseParts);
      baseParts.forEach((part: any, i: number) => {
        const sid = `base-l${lvl.key}-${i}`;
        sources[sid] = { type: "vector", ...sourceSpec(part.path, part), promoteId: "hybas_id" }; // 2026-12-22: for the hover outline
        const fillId = `base-l${lvl.key}-fill-${i}`;
        const outlineId = `base-l${lvl.key}-outline-${i}`;
        entry.fill.push(fillId);
        entry.outline.push(outlineId);
        entry.base.push(fillId, outlineId);
        state.partZoom[fillId] = state.partZoom[outlineId] = baseZooms[i];
        const layer = base ? base.levels[lvl.key] : null;
        basinLayers.push(
          { id: fillId, type: "fill", source: sid, "source-layer": (layer && layer.source_layer) || "basins", metadata: { level: lvl.key, base: true },
            filter: HIDE_ALL, paint: { "fill-color": levelFillExpression(lvl.key), "fill-opacity": state.opacity.basins } },
          { id: outlineId, type: "line", source: sid, "source-layer": (layer && layer.source_layer) || "basins", metadata: { level: lvl.key, base: true },
            filter: HIDE_ALL, paint: { "line-color": outlinePaint(lvl.level).color, "line-width": outlinePaint(lvl.level).width } },
        );
      });
      const parts = lvl.primary ? layerPartitions(manifest.layers.basins) : lvl.pmtiles;
      const partZooms = partZoomRanges(parts);
      parts.forEach((part: any, i: number) => {
        const sid = lvl.primary ? `basins-${i}` : `basins-l${lvl.key}-${i}`;
        sources[sid] = { type: "vector", ...sourceSpec(part.path, part), promoteId: "hybas_id" };
        const fillId = lvl.primary ? (i === 0 ? "basins-fill" : `basins-fill-${i}`) : `basins-l${lvl.key}-fill-${i}`;
        const outlineId = lvl.primary ? (i === 0 ? "basins-outline" : `basins-outline-${i}`) : `basins-l${lvl.key}-outline-${i}`;
        ids.basinsFill.push(fillId);
        ids.basinsOutline.push(outlineId);
        entry.fill.push(fillId);
        entry.outline.push(outlineId);
        state.partZoom[fillId] = state.partZoom[outlineId] = partZooms[i];
        basinLayers.push(
          {
            id: fillId,
            type: "fill",
            source: sid,
            "source-layer": lvl.sourceLayer || "basins",
            metadata: { level: lvl.key },
            paint: { "fill-color": levelFillExpression(lvl.key), "fill-opacity": state.opacity.basins },
          },
          {
            id: outlineId,
            type: "line",
            source: sid,
            "source-layer": lvl.sourceLayer || "basins",
            metadata: { level: lvl.key },
            paint: { "line-color": outlinePaint(lvl.level).color, "line-width": outlinePaint(lvl.level).width },
          }
        );
      });
    });

    // 2026-12-23: only the levels the opening zoom needs (all of them were on until the first filter pass: a large frame
    // asked for sixteen Level 8 tiles and dropped them). A month in the address uses other levels: as before there.
    const opening = state.initialView;
    if (!/^month/.test(opening.metric || "") && !selectedMonthly()) {
      const mode = opening.level && (opening.level === "auto" || state.levels.some((l) => l.key === opening.level)) ? opening.level : state.levelMode;
      const needed = neededZoomRanges(state.levels, mode);
      for (const layer of basinLayers) {
        const z = intersectZoom(needed[layer.metadata.level] || [0, 24], state.partZoom[layer.id] || [0, 24]);
        if (z[1] > z[0]) Object.assign(layer, { minzoom: z[0], maxzoom: z[1] });
        else layer.layout = { visibility: "none" };
      }
    }

    layerPartitions(manifest.layers.occurrences).forEach((part, i) => {
      const sid = `occurrences-${i}`;
      sources[sid] = { type: "vector", ...sourceSpec(part.path, part) };
      const binId = `occurrence-bins-${i}`;
      const occId = i === 0 ? "occurrences-circle" : `occurrences-circle-${i}`;
      const letterId = `occurrences-letter-${i}`;
      ids.bins.push(binId);
      ids.occurrences.push(occId);
      ids.letters.push(letterId);
      if (speciesBinsSpec) {
        // Per-species overview points (Stage 9 releases): shown instead of count bins while searching.
        const sbId = `species-bins-${i}`;
        ids.speciesBins.push(sbId);
        occLayers.push({
          id: sbId,
          type: "circle",
          source: sid,
          "source-layer": speciesBinsSpec.source_layer || "species_bins",
          maxzoom: (speciesBinsSpec.max_zoom ?? 8) + 1,
          layout: { visibility: "none", "circle-sort-key": SMALL_ON_TOP },
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["ln", ["+", 1, ["get", "count"]]], 0, 3.5, 8, 11],
            "circle-color": OCCURRENCE_COLOR,
            "circle-opacity": 0.85,
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 0.8,
          },
        });
      }
      if (groupBinsSpec) {
        // 2026-12-11: overview dots per family and genus (builds from 2026-12-11), coloured by family or genus.
        const gbId = `group-bins-${i}`;
        ids.groupBins.push(gbId);
        occLayers.push({
          id: gbId,
          type: "circle",
          source: sid,
          "source-layer": groupBinsSpec.source_layer || "group_bins",
          maxzoom: (groupBinsSpec.max_zoom ?? 8) + 1,
          layout: { visibility: "none", "circle-sort-key": SMALL_ON_TOP },
          paint: { "circle-radius": GROUP_BIN_RADIUS, "circle-color": OTHER_GROUP_COLOUR, "circle-opacity": 0.9,
                   "circle-stroke-color": DOT_OUTLINE, "circle-stroke-width": 0.8, "circle-stroke-opacity": 0.8 },
        });
      }
      occLayers.push(
        {
          id: binId,
          type: "circle",
          source: sid,
          "source-layer": "occurrence_bins",
          paint: {
            // 2026-12-11: small, see-through dots when zoomed out, so dense regions do not hide the basins.
            "circle-radius": BIN_RADIUS,
            "circle-color": ONE_DOT_COLOUR,
            "circle-opacity": 0.4,
            "circle-stroke-color": "#075985",
            "circle-stroke-width": 0.5,
            "circle-stroke-opacity": 0.7,
          },
        },
        {
          id: occId,
          type: "circle",
          source: sid,
          "source-layer": "occurrences",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 2.5, 13, 5],
            "circle-color": OCCURRENCE_COLOR,
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 1.2,
          },
        },
        {
          // Species-key letters (A, B, C...) over points once zoomed in; hidden until a selection is active.
          id: letterId,
          type: "symbol",
          source: sid,
          "source-layer": "occurrences",
          minzoom: 9,
          layout: {
            visibility: "none",
            "text-field": "",
            "text-font": LETTER_FONT,
            "text-size": 9,
            "text-allow-overlap": true,
            "text-ignore-placement": true,
          },
          paint: { "text-color": "#ffffff" },
        }
      );
    });
    // 2026-12-24: a release in parts can keep its first zoom in a file of its own. MapLibre stretches that file's tiles
    // on inward, over the parts that take over there: every dot was drawn, and counted in the key, twice.
    const occZooms = partZoomRanges(layerPartitions(manifest.layers.occurrences));
    for (const layer of occLayers) {
      const z = occZooms[Number(String(layer.source).replace("occurrences-", ""))];
      if (z && z[1] < 24) layer.maxzoom = Math.min(layer.maxzoom ?? 24, z[1]);
    }
    state.mapLayerIds = ids;

    sources.approved = {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: state.approvedOccurrences,
      },
    };

    // 2026-12-15: on a phone the credits are always the compact (i) kind, whatever MapLibre measures (they took four
    // lines over the map); they start folded (below, on idle)
    const phoneCredits = !embedMode && typeof window !== "undefined" && window.innerWidth <= 700;
    addTileSources(protocol, pmtilesLib, sources); // 2026-12-23: tiles side by side
    const map = new maplibre.Map({
      container: "maplibre-container",
      ...(phoneCredits || embedMode ? { attributionControl: { compact: true } } : {}), // 2026-12-21: and every embed (two lines of credits covered a host's points)
      cooperativeGestures: embedMode, // Stage 19: in a partner's page, scroll the page; Ctrl/⌘ + scroll zooms
      ...(openingView || { bounds: wholeMapBox(true) as any, fitBoundsOptions: { padding: 36 } }), // 2026-12-24
      style: {
        version: 8,
        glyphs: GLYPHS_URL,
        sources: { ...basemapSources(), ...reliefSources(), ...sources },
        layers: [
          {
            id: "background",
            type: "background",
            paint: { "background-color": "#d9e8f2" },
          },
          ...basemapLayers(state.basemap),
          ...reliefLayers(),
          ...rasterLayers,
          ...basinLayers,
          ...occLayers,
          {
            id: "approved-circle",
            type: "circle",
            source: "approved",
            paint: {
              "circle-radius": 6.5,
              "circle-color": "#d97706",
              "circle-stroke-color": "#ffffff",
              "circle-stroke-width": 1.5,
            },
          },
        ],
      },
    });

    wholeView = openingView || embedMode ? null : viewOf(map);
    map.on("resize", () => { if (atWholeView(map)) showWholeMap(map); }); // MapLibre watches its own box, too

    // Registered first so a coordinate-picking click is consumed before layer handlers run.
    map.on("click", (e: any) => {
      if ((figureMapClick(e) || handleMapClickForContrib(e)) && e.originalEvent) { e.originalEvent.bmConsumed = true; return; }
      // 2026-12-24: a dam of the downstream screening says what it is; the record or basin under it stays shut
      const dam = map.getLayer("trace-dams") && !onHostPoint(map, e) ? map.queryRenderedFeatures(e.point, { layers: ["trace-dams"] })[0] : null;
      const d = dam && state.trace?.dams?.dams[Number(dam.properties.i)];
      if (!d || !e.originalEvent) return;
      e.originalEvent.bmConsumed = true;
      new maplibre.Popup({ maxWidth: "260px" }).setLngLat([d.lon, d.lat]).setHTML(damPopupHtml(d, riskBasinName(d.basin), escapeHtml)).addTo(map);
    });
    // 2026-12-21: a click on a host's or a points file's marker belongs to that marker (the host gets
    // basinmap:overlayClick): no basin, record or dot opens under it, whichever listener runs first.
    const consumed = (e: any) => Boolean(e.originalEvent && e.originalEvent.bmConsumed) || onHostPoint(map, e);

    Object.keys(state.levelLayers).forEach((levelKey) => {
      state.levelLayers[levelKey].fill.forEach((layerId: string) => {
        map.on("click", layerId, (e: any) => {
          if (consumed(e)) return;
          if (levelKey !== activeLevelKey()) return; // 2026-12-23: just after a zoom the level left behind still answered, unseen
          // A click on a record dot or bin belongs to that dot, not to the basin underneath.
          const pointLayers = [...ids.occurrences, ...ids.bins, ...ids.speciesBins, ...ids.groupBins, "approved-circle", "user-loc-circle"]
            .filter((id) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
          // 2026-12-13: with a few pixels' grace (more on touch screens), so a near miss on a small dot is not a basin click
          if (pointLayers.length && map.queryRenderedFeatures(dotBox(e.point), { layers: pointLayers }).length) return;
          const feature = e.features && e.features[0];
          if (feature && feature.properties) {
            loadAndRenderBasinShard(feature.properties as BasinScalarProperties, levelKey);
          }
        });
      });
    });

    // 2026-12-22: a clicked record: its card first (a long basin card above hid it), and a box at the dot with
    // the way to the species page
    const openRecord = (feats: any[], e: any, provisional: boolean) => {
      if (!feats || !feats.length || !feats[0].properties) return;
      state.lastPointLngLat = pointCoords(feats[0], e);
      renderOccurrenceDetails(feats[0].properties as OccurrenceProperties, provisional);
      if (!embedMode) showRecordPopup(map, maplibre, feats, state.lastPointLngLat);
      detailsFirst("record");
    };
    ids.occurrences.forEach((layerId) => {
      map.on("click", layerId, (e: any) => {
        if (!consumed(e)) openRecord(e.features, e, false);
      });
    });

    ids.bins.forEach((layerId) => { // 2026-12-13: family/genus bins get the dot popup below instead (2026-12-27: these too, outside embeds)
      map.on("click", layerId, (e: any) => {
        if (dotsNameSpecies() || consumed(e)) return;
        map.easeTo({ center: e.lngLat, zoom: Math.min(map.getZoom() + 2, (manifest.layers.occurrence_bins_max_zoom ?? 8) + 1) });
      });
    });

    map.on("click", "approved-circle", (e: any) => {
      if (!consumed(e)) openRecord(e.features, e, true);
    });

    // Only a failure before the first render (e.g. no WebGL) switches to the SVG fallback. Tile and
    // glyph errors (a basemap provider being slow or offline) must not tear down a working map.
    let mapLoaded = false;
    // A shared view only needs the style and sources, not every background tile: resolve on whichever
    // comes first (a slow or blocked tile host can hold back "load" for a long time).
    const markReady = () => {
      if (resolveMapLoaded) resolveMapLoaded();
    };
    map.once("idle", markReady);
    map.on("styledata", () => {
      if (map.isStyleLoaded()) markReady();
    });
    // Stage 17 part 2: the user's own points, and basin assignment from the same basin tiles.
    const locArchives: Record<string, any> = {};
    connectLocalities({
      map, maplibre,
      // 2026-12-11: suggested places for localities without coordinates (GBIF locality-name index)
      hasLocalityIndex: () => {
        return Boolean(localitySpec());
      },
      suggestPlaces: async (text: string, speciesKey: any, genusKeys: any) => {
        const shards = await localityShards(text);
        return suggestPlaces(shards.filter(Boolean), text, speciesKey, genusKeys, 5);
      },
      speciesName: (key: any) => {
        const r = state.rowByKey.get(String(key));
        return r ? r.name : "";
      },
      levels: () => state.levels,
      entries: () => state.taxonEntries,
      select: (entry: any) => applySelection(entry),
      openBasin: (props: any, levelKey: string) => loadAndRenderBasinShard(props as BasinScalarProperties, levelKey),
      sensitive: (key: any) => sensitiveInfo(state.sensitive, key),
      // Stage 17 part 3: exports
      // (Block bodies, and no "f(x) : y" before an arrow: the build's type stripper reads that as a return type.)
      datasetId: () => {
        return state.dataset ? state.dataset.id : "";
      },
      mapTitle: () => {
        return state.dataset ? state.dataset.title : "this map";
      },
      version: () => {
        return state.manifest ? state.manifest.current_version : "";
      },
      sources: () => {
        if (!state.manifest) return [];
        return exportCredits(state.manifest);
      },
      captureMap: async () => {
        await waitForIdle(map, 8000);
        return (await captureMapCanvas(map)).toDataURL("image/png");
      },
      tile: async (levelKey: string, partIndex: number, z: number, x: number, y: number) => {
        return basinTile(levelKey, partIndex, z, x, y);
      },
    });
    recordTile = async (z: number, x: number, y: number) => {
      const parts = layerPartitions(manifest.layers.occurrences) as any[];
      const lon = ((x + 0.5) / 2 ** z) * 360 - 180;
      const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / 2 ** z))) * 180) / Math.PI;
      const near = (p: any) => {
        if (z < Number(p.min_zoom ?? 0) || z > Number(p.max_zoom ?? 24)) return false;
        const b = p.bounds, d = 360 / 2 ** z;
        return !Array.isArray(b) || (lon >= b[0] - d && lon <= b[2] + d && lat >= b[1] - d && lat <= b[3] + d);
      };
      for (const p of parts.filter(near)) {
        const url = resolveDataUrl(state.publicDataUrl, p.path);
        const res = await (locArchives[url] || (locArchives[url] = new pmtilesLib.PMTiles(url))).getZxy(z, x, y);
        if (res && res.data) return new Uint8Array(res.data);
      }
      return null;
    };
    basinTile = async (levelKey: string, partIndex: number, z: number, x: number, y: number) => {
      const lvl: any = state.levels.find((l) => l.key === levelKey);
      const part = lvl && lvl.pmtiles ? lvl.pmtiles[partIndex] : null;
      if (!part || !part.path) return null;
      const url = resolveDataUrl(state.publicDataUrl, part.path);
      const archive = locArchives[url] || (locArchives[url] = new pmtilesLib.PMTiles(url));
      const res = await archive.getZxy(z, x, y);
      return res && res.data ? new Uint8Array(res.data) : null;
    };

    if (base) void loadRecordBasins(map, base); // 2026-12-14
    map.on("load", () => {
      mapLoaded = true;
      markReady();
      syncMapFiltersAndLayers();
      applyRelief();
      applyOpacity();
    });
    // Recolour basins to the values in view and keep the level note current.
    let choroplethTimer: any = null;
    const scheduleChoropleth = () => {
      if (choroplethTimer) clearTimeout(choroplethTimer);
      choroplethTimer = setTimeout(() => updateChoropleth(), 250);
    };
    map.on("moveend", scheduleChoropleth);
    map.on("moveend", () => scheduleUrlSync());
    map.on("moveend", () => scheduleKeyInView()); // 2026-12-13: the taxon card's "In view only"
    map.on("moveend", () => scheduleMapKeyView()); // 2026-12-19: the dot key counts what is on screen
    let idleCount = 0;
    let domainRetries = 0;
    map.on("idle", () => {
      // The first idle events come once tiles have loaded: compute the initial colour domain then. A view
      // opened from a link can settle before the basin tiles are drawn, which left the basins on a fallback
      // scale with no legend until the map moved: retry (a few times) until the level in view has a domain.
      const missing = !state.spread.on && !selectedMonthly() && !state.metricDomains[`${activeLevelKey()}:${state.selectedMetric}`];
      if (idleCount < 2 || (missing && domainRetries < 12)) {
        if (idleCount >= 2) domainRetries += 1;
        scheduleChoropleth();
      }
      idleCount += 1;
    });
    map.on("zoomend", () => dotsFollowZoom()); // 2026-12-27
    map.on("zoomend", () => renderLevelNote());
    map.on("zoomend", () => updatePlaceZoomHint());
    window.addEventListener("resize", () => { if (state.placeFilter) placeBarBelowTools(); });
    map.on("error", (e: any) => {
      if (mapLoaded || (e && (e.sourceId || e.tile))) return;
      switchToSvgFallback("MapLibre runtime error — interactive SVG active");
    });

    // 2026-12-15: the compass resets north and tilt (visualizePitch), and shows only while the map is rotated or tilted
    map.addControl(new maplibre.NavigationControl({ visualizePitch: true }), "top-right");
    setupCompass(map);
    map.addControl(fullScreenControl(map), "top-right"); // 2026-12-14: works on phones too (fullscreen.ts)
    map.addControl(fitRecordsControl(), "top-right"); // 2026-12-13
    if (embedMode || embedCompact || window.innerWidth <= SHEET_MAX_WIDTH) { // 2026-12-21: every embed (exports keep the full credits) // 2026-12-13: compact embed (2026-12-14: and phones): the credits fold to their (i) button (MapLibre opens them at first); a click opens them
      // 2026-12-15: and they stay folded when a layer adds a credit later (MapLibre unfolds them again, e.g. when the
      // HUC-8 outlines load); only the reader's own click on (i) opens them
      const attrib = document.querySelector<HTMLElement>(".maplibregl-ctrl-attrib");
      if (attrib) {
        let readerOpened = false;
        attrib.addEventListener("click", (e) => {
          if ((e.target as HTMLElement).closest(".maplibregl-ctrl-attrib-button")) readerOpened = !attrib.classList.contains("maplibregl-compact-show");
        }, { capture: true }); // before MapLibre's own toggle, so the observer below never undoes the reader's click
        new MutationObserver(() => {
          if (!readerOpened && attrib.classList.contains("maplibregl-compact-show")) attrib.classList.remove("maplibregl-compact-show");
        }).observe(attrib, { attributes: true, attributeFilter: ["class"] });
        attrib.classList.remove("maplibregl-compact-show");
      }
    }
    watchGraphics(map); // 2026-12-13
    trackMapErrors(map); // 2026-12-21: an image export refuses a picture with failed tiles or fonts
    keepMapSized(map); // 2026-12-21: a map started in a hidden frame fills it once the frame is shown
    watchCredits(); // 2026-12-14 (embeds), 2026-12-15 (full site): the legends keep above the map credits however many lines they take
    map.addControl(new maplibre.ScaleControl({ unit: "metric", maxWidth: 120 }), "bottom-left");
    attachSpeciesTooltip(map, maplibre, [...ids.occurrences, ...ids.speciesBins, "approved-circle"]);
    attachBasinHover(map, maplibre, [...ids.occurrences, ...ids.bins, ...ids.speciesBins, ...ids.groupBins, "approved-circle", "user-loc-circle"]); // 2026-12-22
    map.on("click", () => closeWelcome()); // 2026-12-22: the visitor has started
    map.getCanvasContainer().addEventListener("pointerdown", (e: any) => {
      const r = map.getCanvas().getBoundingClientRect();
      lastPress = { at: map.unproject([e.clientX - r.left, e.clientY - r.top]), t: performance.now() };
    }, true);
    // 2026-12-13: a click near a dot belongs to the dot. Records open their details; summary dots (one species, or one
    // family/genus, at a spot) open a pinned list with links to species pages and "Zoom to records"; count bins zoom in.
    map.on("click", (e: any) => {
      if (consumed(e)) return;
      const visible = (list: string[]) => list.filter((id) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
      const exactLayers = visible([...ids.occurrences, ...(dotsNameSpecies() ? [] : ids.bins), "approved-circle", "user-loc-circle"]);
      if (exactLayers.length && map.queryRenderedFeatures(e.point, { layers: exactLayers }).length) return; // their own handlers ran
      const layers = visible([...ids.occurrences, ...ids.bins, ...ids.speciesBins, ...ids.groupBins]);
      if (!layers.length) return;
      const near = nearestDots(map, map.queryRenderedFeatures(dotBox(e.point), { layers }), e.point);
      if (!near.length) return;
      const lid = near[0].layer.id;
      const recordsZoom = (manifest.layers.occurrence_bins_max_zoom ?? 8) + 1;
      if (ids.occurrences.includes(lid)) {
        openRecord(near.filter((f: any) => ids.occurrences.includes(f.layer.id)), e, false);
      } else if (ids.bins.includes(lid) && !dotsNameSpecies()) {
        map.easeTo({ center: e.lngLat, zoom: Math.min(map.getZoom() + 2, recordsZoom) });
      } else {
        const same = near.filter((f: any) => (ids.speciesBins.includes(lid) ? ids.speciesBins : ids.bins.includes(lid) ? ids.bins : ids.groupBins).includes(f.layer.id));
        showDotPopup(map, maplibre, same, near[0].geometry && near[0].geometry.coordinates ? near[0].geometry.coordinates : e.lngLat, recordsZoom, basinAt(map, e.point),
          ids.speciesBins.includes(lid) || !dotsNameSpecies() ? null : speciesOfDots(map, same, ids.bins.includes(lid) ? "count" : "group"));
      }
    });
    // 2026-12-23: just after a zoom into finer basins, the old ones are gone and the new ones still on their way: a click
    // there found nothing and was lost. It is kept until the basins have come (5 s), unless the map moves or is clicked again.
    let kept = 0;
    map.on("movestart", () => { kept++; });
    map.on("click", (e: any) => {
      const mine = ++kept;
      const orig = e.originalEvent;
      if (!orig || orig.bmKept || consumed(e) || !state.showBasins) return;
      const fills = (state.levelLayers[activeLevelKey()]?.fill || []).filter((id: string) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
      const coming = () => fills.some((id: string) => { const src = map.getLayer(id)?.source; return src && !map.isSourceLoaded(src); });
      const dots = [...ids.occurrences, ...ids.bins, ...ids.speciesBins, ...ids.groupBins, "approved-circle", "user-loc-circle"].filter((id: string) => map.getLayer(id));
      if (!coming() || basinAt(map, e.point) || map.queryRenderedFeatures(dotBox(e.point), { layers: dots }).length) return;
      const until = performance.now() + 5000;
      const wait = () => {
        if (mine !== kept || performance.now() > until) return;
        if (coming()) { setTimeout(wait, 80); return; }
        orig.bmKept = true;
        requestAnimationFrame(() => {
          if (mine === kept) map.fire(Object.assign(new maplibre.MapMouseEvent("click", map, orig), { point: map.project(e.lngLat), lngLat: e.lngLat }));
        });
      };
      setTimeout(wait, 80);
    });
    map.on("moveend", () => {
      dots.dirty = true;
      awayDirty = true;
      // check once the records' tiles have had a moment to draw, and again when the map is idle
      if (awayTimer) clearTimeout(awayTimer);
      awayTimer = setTimeout(() => checkRecordsAway(), 900);
    });
    map.on("idle", () => { if (awayDirty) { awayDirty = false; checkRecordsAway(); } });
    watchRecordsLoading(map);
    watchBasinsLoading(map);
    // 2026-12-13: a signal for the link-preview pictures (scripts/make_previews.py waits for it)
    map.once("idle", () => { document.documentElement.dataset.mapReady = "1"; });
    map.on("idle", () => { if (state.overlays.size) updateOverlayCounts(); });
    map.on("idle", () => {
      if (dots.dirty) {
        dots.dirty = false;
        recountDots();
      }
    });

    state.mapInstance = map;
    map.on("movestart", (e: any) => { if (e && e.originalEvent) userMovedMap = true; }); // 2026-12-19
    state.usingMapLibre = true;
    if (dots.mode && dots.auto && !dots.only) { dots.mode = zoomDotMode(""); rebuildDotGroups(); } // 2026-12-27: the names came first
    renderOverlayPicker(); // 2026-12-12: the map menu is drawn before the map engine starts
    // Read-only handle for diagnostics and browser tests (e.g. basinmap.map.queryRenderedFeatures()).
    (window as any).basinmap = { map, state };
    const hud = getEl("hud-engine");
    if (hud) {
      hud.textContent = `Map engine: MapLibre GL JS + PMTiles (${approvedUrl ? "live" : "ready"})`; // hidden: for diagnostics and browser tests
      hud.classList.add("hidden");
    }
    return true;
  } catch (_err) {
    return false;
  }
}

/** 2026-12-14: in an embed, a map that cannot start (no WebGL, blocked graphics) says so, instead of a blank blue box. */
function showEmbedNoMap(): void {
  if (!embedMode || getEl("embed-nomap")) return;
  const box = document.createElement("div");
  box.id = "embed-nomap";
  box.setAttribute("role", "status");
  const full = new URL(window.location.href);
  full.searchParams.delete("embed"); full.searchParams.delete("compact");
  box.innerHTML = `<div class="embed-nomap-card"><strong>The interactive map could not start here.</strong>
    <p>It needs WebGL graphics, which this browser or device has switched off or does not offer. Most up-to-date browsers on computers and phones have it.</p>
    <a href="${escapeHtml(full.toString())}" target="_blank" rel="noopener">Open the full map ↗</a></div>`;
  document.body.appendChild(box);
}

function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (_err) {
    return false;
  }
}

function switchToSvgFallback(reason: string): void {
  leaveOpeningView(); // it has no colours for every map
  mapInWords();
  showEmbedNoMap();
  state.usingMapLibre = false;
  getEl("basins-loading")?.classList.add("hidden");
  const ml = getEl("maplibre-container");
  const svg = getEl("svg-map-container");
  const hud = getEl("hud-engine");
  if (ml) ml.classList.add("hidden");
  if (svg) svg.classList.remove("hidden");
  simpleMode = true;
  window.addEventListener("resize", () => { clearTimeout(simpleTimer); simpleTimer = setTimeout(renderSvgMapFallback, 250); });
  if (hud) {
    // 2026-12-22: shown only when the full map cannot run, in plain words
    hud.textContent = "A simplified map is shown: this browser could not start the full one.";
    hud.title = reason;
    hud.classList.remove("hidden");
  }
  renderSvgMapFallback();
}

/** Default the year filter to the release's own span (all records visible on first load). Releases
 * built before temporal_coverage existed fall back to 1900 through the current year. */
function applyReleaseYearRange(manifest: ReleaseManifest): void {
  const span = manifest.temporal_coverage;
  const thisYear = new Date().getFullYear();
  state.minYear = span && span.min_year > 0 ? span.min_year : 1900;
  state.maxYear = span && span.max_year > 0 ? span.max_year : thisYear;
  releaseYears = [state.minYear, state.maxYear]; // 2026-12-20: the years chip shows only a narrower range
  const yearMin = getEl("filter-year-min");
  const yearMax = getEl("filter-year-max");
  if (yearMin) yearMin.value = String(state.minYear);
  if (yearMax) yearMax.value = String(state.maxYear);
}

function syncMapFiltersAndLayers(): void {
  renderLivebearerSwitch(); // 2026-12-22
  renderMapKey(); // 2026-12-13
  renderFilterChips(); // 2026-12-20
  if (state.usingMapLibre && state.mapInstance) {
    const map = state.mapInstance;
    const occVis = state.showOccurrences ? "visible" : "none";
    const appVis = state.showApproved ? "visible" : "none";

    state.levelRanges = levelZoomRanges(metricLevels(), metricLevelMode());
    for (const levelKey of Object.keys(state.levelLayers)) {
      // 2026-12-14: a level the colouring cannot use (monthly values exist on Levels 3 and 6 only) is hidden; it used
      // to stay drawn on top in grey, e.g. Level 8 over a monthly temperature map
      const range = state.levelRanges[levelKey] || (Object.keys(state.levelRanges).length ? [0, 0] : [0, 24]);
      const shown = state.showBasins && range[1] > range[0];
      const entry = state.levelLayers[levelKey];
      for (const layerId of [...entry.fill, ...entry.outline]) {
        if (!map.getLayer(layerId)) continue;
        // 2026-12-15: each tile archive only within its own zooms (an overview archive is not stretched under the
        // detailed ones: the doubled, sketchy-looking outlines)
        const z = intersectZoom(range, state.partZoom[layerId] || [0, 24]);
        const on = shown && z[1] > z[0];
        map.setLayoutProperty(layerId, "visibility", on ? "visible" : "none");
        if (on) map.setLayerZoomRange(layerId, z[0], z[1]);
      }
      for (const layerId of entry.fill) {
        if (map.getLayer(layerId)) map.setPaintProperty(layerId, "fill-color", levelFillExpression(levelKey));
      }
    }
    applyOutlineStyle(); // 2026-12-15: the finest level is lighter when nested
    applyParentOutlines();
    renderLevelNote();
    renderChoroplethLegend();

    // Undated records (year 0, common for old museum specimens) are never hidden by the year range,
    // matching the list filter.
    const filterExpr: any[] = [
      "all",
      [
        "any",
        ["==", ["get", "year"], 0],
        ["all", [">=", ["get", "year"], state.minYear], ["<=", ["get", "year"], state.maxYear]],
      ],
    ];
    if (state.selectedSpecies) {
      filterExpr.push(["==", ["get", "scientificName"], state.selectedSpecies]);
    }
    const taxonFilter = selectionFilter(state.keyEntries, state.hiddenSpecies, state.useSpeciesKey);
    // Approved overlay points carry scientificName only, so they always use name matching.
    const approvedTaxonFilter = selectionFilter(state.keyEntries, state.hiddenSpecies, false);
    const filtering = Boolean(state.selectedSpecies || taxonFilter);
    // Stage 13: record filters apply to GBIF record points only (bins and basin colours count all records).
    const recordClauses = recordFilterClauses(state.recordFilters);
    // 2026-12-25: a narrower range of years too: the overview dots kept showing all years under a chip that said "1900–1950"
    const recordFiltering = recordsFiltered();
    // 2026-12-12: one place alone (country or state codes in the tiles); "fade" leaves the filter alone and dims instead.
    const placeExpr = state.placeFilter && state.placeFilter.mode === "only" ? placeExpression(state.placeFilter.codes) : null;
    const withPlace = (f: any) => (placeExpr ? (f ? ["all", f, placeExpr] : placeExpr) : f);
    // 2026-12-12: records far from their species' other records are hidden unless shown (not a "record filter":
    // the overview bins leave them out already, so this must not switch the bins off)
    const guessHide = state.recordFilters.showFar ? null : guessedClause();
    const farHide = farFieldAvailable() ? farClause(Boolean(state.recordFilters.showFar)) : null;
    const occBase0 = [...(recordFiltering ? [...filterExpr, ...recordClauses] : filterExpr), ...(farHide ? [farHide] : []), ...(guessHide ? [guessHide] : [])];
    // 2026-12-22: livebearers hidden (the killifish map): records and species dots by key, overview dots by genus
    const lb = livebearersHidden() ? livebearerSet() : null;
    const lbRecords = lb ? keepRecords(lb) : null;
    const both = (a: any, b: any) => (a && b ? ["all", a, b] : a || b || null);
    const occBase = [...occBase0, ...(placeExpr ? [placeExpr] : []), ...(lbRecords ? [lbRecords] : [])];
    const occFilter = taxonFilter ? [...occBase, taxonFilter] : occBase;
    const approvedFilter = [...filterExpr, ...(approvedTaxonFilter ? [approvedTaxonFilter] : []), ...(lb ? [keepNames(lb)] : [])];
    const keyed = state.keyEntries.length > 0;

    // 2026-12-11: colour dots by family or genus when no search is active.
    const grouping = dotsGrouping();
    const onlyFilter = grouping ? groupFilter(dots.groups.find((g: any) => g.label === dots.only)) : null;
    const groupColour = grouping ? groupColourExpression(dots.view) : null;
    const groupBinIds = state.mapLayerIds.groupBins || [];
    const hasGroupBins = groupBinIds.length > 0;
    for (const layerId of groupBinIds) {
      if (!map.getLayer(layerId)) continue;
      // the overview dots per family and genus cannot show species: species mode uses the per-species ones
      // (in one colour, the plain overview dots cannot leave livebearers out: these stand in for them)
      const oneColour = Boolean(lb) && !grouping && !fadeNeedsSpeciesDots();
      const byLabel = (grouping && dots.mode !== "species" && !fadeNeedsSpeciesDots()) || oneColour;
      map.setLayoutProperty(layerId, "visibility", byLabel && state.showOccurrences && !recordFiltering ? "visible" : "none");
      if (byLabel) {
        const lc = oneColour ? OCCURRENCE_COLOR : labelColourExpression(dots.mode === "family" ? colourGroups(dots.groups, "family", null) : dots.view, dots.mode);
        map.setPaintProperty(layerId, "circle-color", lc);
        map.setPaintProperty(layerId, "circle-stroke-color", DOT_OUTLINE);
        map.setPaintProperty(layerId, "circle-stroke-width", 0.8 * dotRing());
        map.setFilter(layerId, withPlace(both(oneColour ? null : labelFilter(dots.only, dots.mode), lb ? keepGroupBins() : null)));
      }
    }
    for (const layerId of state.mapLayerIds.occurrences) {
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, "visibility", occVis);
        map.setFilter(layerId, onlyFilter ? [...occFilter, onlyFilter] : occFilter);
        map.setPaintProperty(layerId, "circle-color", groupColour || colorExpression(state.keyEntries, state.useSpeciesKey, OCCURRENCE_COLOR));
        if (recordFieldsAvailable()) {
          // Type specimens get a brown ring so they stand out (Stage 13 part 3).
          // Coloured by family or genus: a dark ring, so vivid dots read on light and dark basins alike.
          map.setPaintProperty(layerId, "circle-stroke-color", ["case", ["!=", ["to-string", ["get", "typeStatus"]], ""], "#92400e", grouping ? DOT_OUTLINE : "#ffffff"]);
          map.setPaintProperty(layerId, "circle-stroke-width", ["case", ["!=", ["to-string", ["get", "typeStatus"]], ""], 2.5, (grouping ? 0.9 : 1.2) * dotRing()]);
        }
        map.setPaintProperty(layerId, "circle-radius", keyed
          ? ["interpolate", ["linear"], ["zoom"], 4, 3.5, 9, 6, 13, 8]
          : ["interpolate", ["linear"], ["zoom"], 8, 2.5, 13, 5]);
      }
    }
    for (const layerId of state.mapLayerIds.letters) {
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, "visibility", keyed && state.showOccurrences ? "visible" : "none");
        map.setLayoutProperty(layerId, "text-field", letterExpression(state.keyEntries, state.useSpeciesKey));
        map.setFilter(layerId, occFilter);
      }
    }
    const speciesBinFilter = selectionFilter(state.keyEntries, state.hiddenSpecies, true);
    for (const layerId of state.mapLayerIds.speciesBins) {
      if (map.getLayer(layerId)) {
        // Per-species overview dots summarise all records, so they step aside while record filters are on.
        // Overview colours by family/genus come from group_bins; per-species dots are for searches.
        const speciesMode = (grouping && dots.mode === "species") || fadeNeedsSpeciesDots(); // 2026-12-13
        map.setLayoutProperty(layerId, "visibility", (keyed || speciesMode) && state.showOccurrences && !recordFiltering ? "visible" : "none");
        const placed = state.recordFilters.showFar ? null : guessedBinsClause(guessedNow(), ...thisRelease());
        map.setFilter(layerId, withPlace(both(keyed ? speciesBinFilter : both(onlyFilter, lbRecords), placed)));
        map.setPaintProperty(layerId, "circle-color", groupColour || colorExpression(state.keyEntries, true, OCCURRENCE_COLOR));
        map.setPaintProperty(layerId, "circle-radius", grouping ? GROUP_BIN_RADIUS : state.spread.on ? SPREAD_DOT_RADIUS
          : ["interpolate", ["linear"], ["ln", ["+", 1, ["get", "count"]]], 0, 3.5, 8, 11]);
        map.setPaintProperty(layerId, "circle-stroke-color", grouping ? DOT_OUTLINE : "#ffffff");
        map.setPaintProperty(layerId, "circle-stroke-width", 0.8 * dotRing());
      }
    }
    // Aggregated bins carry counts only; hide them while a species/taxon filter is active.
    for (const layerId of state.mapLayerIds.bins) {
      if (map.getLayer(layerId)) {
        const covered = fadeNeedsSpeciesDots() || (grouping && (dots.mode === "species" ? state.mapLayerIds.speciesBins.length > 0 : hasGroupBins)) || Boolean(lb);
        map.setLayoutProperty(layerId, "visibility", filtering || recordFiltering || covered ? "none" : occVis);
        map.setFilter(layerId, placeExpr);
      }
    }
    syncOverlayLayers(map, occBase0, placeExpr, recordFiltering, "visible"); // own tick boxes, not the records switch
    if (map.getLayer("approved-circle")) {
      map.setLayoutProperty("approved-circle", "visibility", appVis);
      map.setFilter("approved-circle", approvedFilter);
    }
    for (const b of BASEMAPS) {
      const id = `basemap-${b.id}`;
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", b.id === state.basemap ? "visible" : "none");
    }
    if (map.getLayer("basemap-gibs")) map.setLayoutProperty("basemap-gibs", "visibility", state.basemap === "gibs" ? "visible" : "none");
    applyOpacity();
    dots.dirty = true;
    renderDotKey();
    scheduleUrlSync();
  } else {
    renderSvgMapFallback();
    scheduleUrlSync(); // 2026-12-28: the address follows here too
  }
}

// --- 2026-12-11: find GBIF records by locality name ---------------------------------------------------

const locShardCache = new Map<string, any>();

function localitySpec(): any {
  const l: any = state.manifest ? (state.manifest.layers as any).localities : null;
  return l && l.template && Array.isArray(l.prefixes) ? l : null;
}

async function localityShards(text: string): Promise<any[]> {
  const spec = localitySpec();
  if (!spec) return [];
  const keys = pickShards(locWords(text), spec);
  return Promise.all(keys.slice(0, 40).map(async (k) => {
    const url = resolveDataUrl(state.publicDataUrl, shardUrl(spec, k));
    if (locShardCache.has(url)) return locShardCache.get(url);
    const doc = await fetchJsonWithTimeout(url, 15000).catch(() => null);
    if (locShardCache.size > 60) locShardCache.clear();
    locShardCache.set(url, doc);
    return doc;
  }));
}

function speciesNamesHtml(keys: any[]): string {
  const names = keys.slice(0, 4).map((k: any) => {
    const r = state.rowByKey.get(String(k));
    const sens = r ? sensitiveBadgeHtml(sensitiveInfo(state.sensitive, r.key), escapeHtml) : "";
    return r ? `<em>${escapeHtml(r.name)}</em>${sens ? ` ${sens}` : ""}` : "";
  }).filter(Boolean);
  const more = keys.length > 4 ? ` +${keys.length - 4}` : "";
  return names.length ? names.join(", ") + more : "";
}

let locSearchGen = 0;
let locResults: any[] = [];

function placeMarkers(places: any[]): void {
  const map = state.mapInstance;
  if (!map || !state.usingMapLibre) return;
  const data = { type: "FeatureCollection", features: places.map((p, i) => ({ type: "Feature", properties: { i },
    geometry: { type: "Point", coordinates: [p.lon, p.lat] } })) };
  const src = map.getSource("loc-search");
  if (src) src.setData(data);
  else {
    map.addSource("loc-search", { type: "geojson", data });
    map.addLayer({ id: "loc-search-ring", type: "circle", source: "loc-search",
      paint: { "circle-radius": 9, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#b45309", "circle-stroke-width": 2.5 } });
  }
}

function renderLocResults(query: string, places: any[], note: string): void {
  const box = getEl("loc-search-results");
  if (!box) return;
  if (!query.trim()) {
    box.innerHTML = "";
    placeMarkers([]);
    return;
  }
  if (!places.length) {
    box.innerHTML = `<p class="muted-note">${escapeHtml(note || "No GBIF record on this map has that locality text.")}</p>`;
    placeMarkers([]);
    return;
  }
  const total = places.reduce((s, p) => s + p.records, 0);
  box.innerHTML = `<p class="muted-note">${places.length === 50 ? "First 50 places" : `${places.length} place${places.length === 1 ? "" : "s"}`}, ${total.toLocaleString("en-US")} record${total === 1 ? "" : "s"}. Rings on the map; click one here to go there.</p>
    <ul class="loc-place-list">${places.map((p, i) => `<li><button type="button" class="loc-place" data-place="${i}">
      <span class="loc-place-text">${escapeHtml(p.text)}</span>
      <span class="muted-note">${escapeHtml(p.country || "")}${p.country ? " · " : ""}${p.records.toLocaleString("en-US")} record${p.records === 1 ? "" : "s"}${p.species.length ? ` · ${speciesNamesHtml(p.species)}` : ""}</span>
    </button>${p.gbifID ? ` <a class="muted-note" href="https://www.gbif.org/occurrence/${escapeHtml(p.gbifID)}" target="_blank" rel="noopener noreferrer">record</a>` : ""}</li>`).join("")}</ul>
    <button type="button" class="btn btn-small btn-ghost" id="loc-fit">Zoom to all</button>`;
  placeMarkers(places);
}

async function runLocalitySearch(query: string): Promise<void> {
  const gen = ++locSearchGen;
  const words = locWords(query);
  if (!words.length) {
    locResults = [];
    renderLocResults(query, [], query.trim() ? "Type a place name or code (words such as “de”, “the” or “km” are not searched)." : "");
    return;
  }
  const shards = await localityShards(query);
  if (gen !== locSearchGen) return;
  locResults = matchPlaces(shards.filter(Boolean), query, 50);
  renderLocResults(query, locResults, "");
}

function bindLocalitySearch(): void {
  const input = getEl("loc-search");
  const box = getEl("loc-search-results");
  if (!input || !box) return;
  let timer: any = null;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => void runLocalitySearch(String(input.value || "")), 250);
  });
  box.addEventListener("click", (e: any) => {
    const map = state.mapInstance;
    const b = e.target && e.target.closest ? e.target.closest("button") : null;
    if (!b || !map) return;
    if (b.id === "loc-fit" && locResults.length) {
      const xs = locResults.map((p) => p.lon);
      const ys = locResults.map((p) => p.lat);
      map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 60, maxZoom: 11 });
      return;
    }
    const p = locResults[Number(b.getAttribute("data-place"))];
    if (p) map.flyTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 11) });
  });
}

/** Show the locality search when the release has an index (builds from 2026-12-11). */
function updateLocalitySearchVisibility(): void {
  const row = getEl("loc-search-row");
  if (row) row.classList.toggle("hidden", !localitySpec());
  locShardCache.clear();
  locResults = [];
  const input = getEl("loc-search");
  if (input && input.value) void runLocalitySearch(String(input.value));
}

// --- 2026-12-11: colour record dots by family or genus -------------------------------------------

const dots = {
  mode: "", // "one" | "family" | "genus"; "" until the species index has loaded
  def: "one", // this map's default
  chosen: false, // set by the reader (the menu) or by a link
  auto: false, // 2026-12-27: `mode` follows the zoom (the full site's default; an embed only with dc=auto)
  only: "", // show only this family or genus
  groups: [] as any[], // every family/genus of the release
  view: [] as any[], // coloured groups (genus: by records in view)
  counts: null as Map<string, number> | null,
  sig: "",
  dirty: false,
  retries: 0,
  sorting: 0, // 2026-12-27: until this time (ms) a new grouping waits for its dots: the key does not list the whole world's
};

// 2026-12-22: "Hide livebearers" on the killifish map (livebearers.ts)
let hideLivebearers = false;
let livebearerCache: { rows: any; set: Livebearers } | null = null;

function livebearerSet(): Livebearers {
  if (!livebearerCache || livebearerCache.rows !== state.speciesRows) livebearerCache = { rows: state.speciesRows, set: livebearersOf(state.speciesRows) };
  return livebearerCache.set;
}

/** Only the killifish map offers it, and only a release whose overview dots carry their genus. */
function livebearersOffered(): boolean {
  return state.usingMapLibre && !onOpeningView() && (!state.dataset || state.dataset.id === "default") && state.useSpeciesKey && (state.mapLayerIds.groupBins || []).length > 0
    && livebearerSet().keys.length > 0;
}

/** Hidden now: a species, genus or family that was searched for is always shown. */
function livebearersHidden(): boolean {
  return hideLivebearers && livebearersOffered() && !state.keyEntries.length && !state.selectedSpecies;
}

function livebearerNote(where: string): string {
  return livebearersHidden() ? `<p class="muted-note">Livebearers are hidden. ${escapeHtml(where)}</p>` : "";
}

function renderLivebearerSwitch(): void {
  const row = getEl("livebearers-row");
  const box: any = getEl("toggle-livebearers");
  if (!row || !box) return;
  row.classList.toggle("hidden", !livebearersOffered());
  box.checked = hideLivebearers;
}

function setLivebearersHidden(on: boolean): void {
  hideLivebearers = on;
  rebuildDotGroups();
  syncMapFiltersAndLayers();
  renderCardSpecies();
  if (state.report && (state.report as any).kind === "view") renderReport();
}

let fadeOthers = false; // the switch under a threatened or introduced colouring

/** Which dots the shown colouring is about, when it is about some of them. */
function fadeSubject(): "threatened" | "introduced" | "" {
  const id = state.selectedMetric;
  if (id === "threatened_count") return state.useSpeciesKey ? "threatened" : "";
  return id === "introduced_count" || id === "introduced_species" ? "introduced" : "";
}

function fadeKind(): "threatened" | "introduced" | "" {
  return fadeOthers && state.showBasins ? fadeSubject() : ""; // without the basins there is no legend, so no switch
}

let threatenedKeys: { rows: any; expr: any[] } | null = null;

/** The dots that keep their full strength while the others fade, or null. */
function fadeExpression(): any[] | null {
  const kind = fadeKind();
  if (kind === "introduced") return ["in", ["to-string", ["get", "establishmentMeans"]], ["literal", INTRODUCED_VALUES]];
  if (kind !== "threatened") return null;
  if (!threatenedKeys || threatenedKeys.rows !== state.speciesRows) {
    const keys = state.speciesRows.filter((r: any) => r.threatened).map((r: any) => String(r.key));
    threatenedKeys = { rows: state.speciesRows, expr: ["in", ["to-string", ["get", "speciesKey"]], ["literal", keys]] };
  }
  return threatenedKeys.expr;
}

/** Overview dots per family carry no species: the per-species ones stand in while the others fade. */
function fadeNeedsSpeciesDots(): boolean {
  return fadeKind() === "threatened" && state.keyEntries.length === 0 && state.mapLayerIds.speciesBins.length > 0;
}

/** The legend's switch, and what it can do at this zoom. */
function fadeSwitchHtml(): string {
  const kind = fadeSubject();
  if (!kind || !state.showOccurrences) return "";
  const from = Number((state.manifest?.layers as any)?.occurrence_bins_max_zoom ?? 8) + 1;
  const wait = kind === "introduced" && fadeOthers && state.mapInstance && state.mapInstance.getZoom() < from;
  return `<label class="legend-fade"><input type="checkbox" data-fade-others${fadeOthers ? " checked" : ""} /> ${kind === "threatened" ? "Fade species that are not threatened" : "Fade records not stated as introduced"}</label>
    ${wait ? `<div class="legend-sub">Shows from zoom ${from}: zoom in to single records.</div>` : ""}`;
}

function dotsGrouping(): boolean {
  return (dots.mode === "family" || dots.mode === "genus" || dots.mode === "species") && state.useSpeciesKey && dots.groups.length > 0
    && state.keyEntries.length === 0;
}

function rebuildDotGroups(): void {
  dots.groups = dots.mode === "family" || dots.mode === "genus" || dots.mode === "species" ? speciesGroups(state.speciesRows, dots.mode) : [];
  if (hideLivebearers && livebearersOffered()) { // the key's totals and swatches without them; the order, and so the colours, stay
    const gone = new Set(livebearerSet().keys);
    for (const g of dots.groups) {
      if (!g.keys.some((k: string) => gone.has(k))) continue;
      g.keys = g.keys.filter((k: string) => !gone.has(k));
      g.total = g.keys.reduce((t: number, k: string) => t + (Number(state.rowByKey.get(k)?.occurrence_count) || 0), 0);
    }
    if (dots.only && !dots.groups.some((g: any) => g.label === dots.only && g.keys.length)) dots.only = "";
  }
  // Families keep one colour each everywhere; genera start from the release's 10 most recorded.
  dots.view = colourGroups(dots.groups, dots.mode, null);
  dots.sig = colourSignature(dots.view);
  dots.counts = null;
  if (dots.only && !dots.groups.some((g: any) => g.label === dots.only)) dots.only = "";
  syncDotMenu();
}

/** 2026-12-26: the menu says how the dots are coloured now. While a taxon is shown that is by genus or by species. */
function syncDotMenu(): void {
  const sel = getEl("dot-mode");
  if (!sel) return;
  const rows = state.selection && state.keyEntries.length ? selectedRows() : null;
  const names: any = { genus: "Genus", species: "Species" };
  for (const opt of [...sel.options] as any[]) {
    if (opt.value === "auto") {
      opt.disabled = !state.useSpeciesKey;
      const now = dots.auto && !rows && dots.mode !== "one" ? dotNoun(dots.mode, false) : "";
      opt.textContent = `Automatic: follows the zoom${now ? ` (now ${now})` : ""}`;
      continue;
    }
    opt.disabled = rows ? !names[opt.value] || (opt.value === "genus" && !severalGenera(rows)) : opt.value !== "one" && !state.useSpeciesKey;
    if (names[opt.value]) opt.textContent = rows ? names[opt.value] : `${names[opt.value]} (top 10 in view)`;
  }
  sel.value = dots.auto && state.useSpeciesKey ? "auto" : rows ? (state.keyEntries.some((k) => k.genus) ? "genus" : "species") : dots.mode || "one";
}

/** Called when a release's species index has loaded (start-up and dataset switches). */
function setupDotGroups(): void {
  dots.def = state.useSpeciesKey ? defaultDotMode(state.speciesRows) : "one";
  if (!dots.chosen || !dots.mode) dots.mode = dots.auto && !dots.only ? zoomDotMode("") : dots.def;
  rebuildDotGroups();
  syncMapFiltersAndLayers();
}

/** 2026-12-27: the automatic view's colouring at the map's zoom. */
function zoomDotMode(now: string): string {
  const map = state.usingMapLibre ? state.mapInstance : null;
  if (!map || !state.useSpeciesKey) return dots.def;
  return autoDotMode(map.getZoom(), dots.def, state.speciesRows.filter((r: any) => Number(r.occurrence_count) > 0).length > 1, now);
}

/** After a zoom: families far out, then genera, then species. One group picked in the key stays as it is until it is let go. */
function dotsFollowZoom(): void {
  if (!dots.auto || dots.only || !dots.mode) return;
  const mode = zoomDotMode(dots.mode);
  if (mode === dots.mode) return;
  dots.mode = mode;
  dots.retries = 0;
  dots.sorting = performance.now() + 5000;
  setTimeout(() => { if (dots.sorting && performance.now() >= dots.sorting) { dots.sorting = 0; renderDotKey(); } }, 5050);
  rebuildDotGroups();
  if (!state.selection || !rebuildKey()) syncMapFiltersAndLayers();
}

/** An embed made from the automatic view says so: embeds without dc= keep one grouping at every zoom. */
function withAutoDots(link: string): string {
  if (!link || !dots.auto || dots.only || /[?&]dc=/.test(link)) return link;
  const [address, hash] = link.split("#");
  return `${address}${address.includes("?") ? "&" : "?"}dc=auto${hash ? `#${hash}` : ""}`;
}

/** What the reader has chosen: "auto" or one colouring. */
function dotChoice(): string {
  return dots.auto ? "auto" : dots.mode || "one";
}

function setDotMode(choice: string): void {
  dots.sorting = 0;
  dots.auto = choice === "auto";
  dots.chosen = !dots.auto;
  dots.only = "";
  dots.retries = 0;
  dots.mode = dots.auto ? zoomDotMode("") : choice || "one";
  rebuildDotGroups();
  if (!state.selection || !rebuildKey()) syncMapFiltersAndLayers();
}

/** The switch in the key on the map (full site): the automatic view, or one grouping for every zoom. */
function dotSwitchHtml(): string {
  if (embedMode || !state.useSpeciesKey || !state.showOccurrences || storyDotsAway || storyOwnDots) return "";
  const rows = state.selection ? selectedRows() : null;
  const by = rows ? (rows.length < 2 ? [] : severalGenera(rows) ? ["genus", "species"] : [])
    : dots.def === "family" ? ["family", "genus", "species"] : dots.def === "genus" ? ["genus", "species"] : state.speciesRows.length > 1 ? ["species"] : [];
  if (!by.length) return "";
  const on = dots.auto ? "auto" : rows ? (state.keyEntries.some((k) => k.genus) ? "genus" : "species") : dots.mode;
  const name: Record<string, string> = { auto: "Auto", family: "Family", genus: "Genus", species: "Species" };
  return `<div class="mk-by" role="group" aria-label="Color dots by">${["auto", ...by].map((m) =>
    `<button type="button" data-mk="by:${m}" aria-pressed="${m === on}"${m === "auto" ? ` title="Follows the zoom: broad groups far out, species close up"` : ""}>${name[m]}</button>`).join("")}</div>`;
}

/** Count records per group in view; for genera, re-colour the 10 most recorded here. */
function recountDots(): void {
  const map = state.mapInstance;
  if (!map || !state.usingMapLibre || !dotsGrouping()) return;
  const layers = [...(state.mapLayerIds.groupBins || []), ...state.mapLayerIds.speciesBins, ...state.mapLayerIds.occurrences].filter((id) => map.getLayer(id)
    && map.getLayoutProperty(id, "visibility") !== "none");
  let feats: any[] = [];
  try {
    feats = layers.length ? map.queryRenderedFeatures({ layers }) : [];
  } catch (_err) {
    feats = [];
  }
  if (!feats.length && layers.length && dots.retries < 20) {
    dots.retries += 1;
    dots.dirty = true; // tiles not drawn yet: count again at the next idle
    return;
  }
  dots.retries = 0;
  dots.sorting = 0;
  dots.counts = countFeatures(feats, keyIndex(dots.groups), dots.mode);
  if (dots.mode !== "family" && !dots.only) {
    const view = colourGroups(dots.groups, dots.mode, dots.counts);
    const sig = colourSignature(view);
    if (view.length && sig !== dots.sig) {
      dots.view = view;
      dots.sig = sig;
      const expr = groupColourExpression(view);
      for (const id of state.mapLayerIds.occurrences) if (map.getLayer(id)) map.setPaintProperty(id, "circle-color", expr);
      if (dots.mode === "species") for (const id of state.mapLayerIds.speciesBins) if (map.getLayer(id)) map.setPaintProperty(id, "circle-color", expr);
      const lexpr = labelColourExpression(view, "genus");
      for (const id of state.mapLayerIds.groupBins || []) {
        if (!map.getLayer(id)) continue;
        map.setPaintProperty(id, "circle-color", lexpr);
        map.setPaintProperty(id, "circle-stroke-color", lexpr);
      }
    }
  }
  renderDotKey();
}

function renderDotKey(): void {
  renderMapKey(); // 2026-12-13: the key on the map follows the same state
  const box = getEl("dot-key");
  if (!box) return;
  syncDotMenu();
  if (state.selection && state.keyEntries.length) {
    const byGenus = state.keyEntries.some((k) => k.genus);
    const grey = state.keyEntries.some((k) => !k.genus && !k.letter && !k.hybrid);
    const text = byGenus ? "The most recorded genera have their own colors. Choose Species to tell the species apart."
      : !grey ? "Each species has its own letter."
        : keyFollowsView(selectedRows()) ? `Letters and colors go to the species on screen, up to ${MAX_KEY_SPECIES}; the rest are gray.`
          : `The ${MAX_KEY_SPECIES} most recorded species have letters and colors; the rest are gray.`;
    box.innerHTML = `<p class="muted-note">${text}</p>`;
    return;
  }
  if (!(dots.mode === "family" || dots.mode === "genus" || dots.mode === "species")) {
    box.innerHTML = "";
    return;
  }
  if (!state.useSpeciesKey) {
    box.innerHTML = `<p class="muted-note">This release's records do not carry species keys, so dots use one color.</p>`;
    return;
  }
  const colourOf = new Map<string, string>();
  const colouring = dots.mode === "family" ? colourGroups(dots.groups, "family", null) : dots.view;
  for (const g of colouring) colourOf.set(g.label, g.colour);
  const counted = dots.counts && dots.counts.size > 0;
  const rows = counted
    ? colourGroups(dots.groups, dots.mode, dots.counts).map((g: any) => ({ ...g, colour: colourOf.get(g.label) || OTHER_GROUP_COLOUR }))
    : colouring.filter((g: any) => g.total > 0);
  const top = rows.filter((g: any) => g.colour !== OTHER_GROUP_COLOUR);
  const rest = rows.filter((g: any) => g.colour === OTHER_GROUP_COLOUR);
  const noun = dotNoun(dots.mode, true);
  const num = (n: number) => n.toLocaleString("en-US");
  const kinds = genusKinds(dots.mode === "genus" ? top.map((g: any) => g.label) : [], state.speciesRows);
  const item = (g: any) => {
    const n = counted ? g.inView : g.total;
    const name = dots.mode !== "family" ? `<em>${escapeHtml(g.label)}</em>${kinds.get(g.label) ? ` <span class="fish-kind">${escapeHtml(kinds.get(g.label)!)}</span>` : ""}` : escapeHtml(g.label);
    const on = dots.only === g.label;
    return `<li><button type="button" class="dot-key-item${on ? " active" : ""}" data-dot-group="${escapeHtml(g.label)}" aria-pressed="${on}"
      title="${on ? "Show all again" : `Show only ${escapeHtml(g.label)}`}"><span class="dot-swatch" style="background:${g.colour}"></span>${name}<span class="dot-count">${num(n)}</span></button></li>`;
  };
  const restRecords = rest.reduce((s: number, g: any) => s + (counted ? g.inView : g.total), 0);
  const restLine = rest.length
    ? `<li class="dot-key-rest"><span class="dot-swatch" style="background:${OTHER_GROUP_COLOUR}"></span>${num(rest.length)} other ${noun}<span class="dot-count">${num(restRecords)}</span></li>`
    : "";
  const onlyRow = dots.only && !rows.some((g: any) => g.label === dots.only)
    ? item({ label: dots.only, colour: colourOf.get(dots.only) || OTHER_GROUP_COLOUR, inView: 0, total: 0 }) : "";
  const oldBuild = dots.mode === "species" ? !state.mapLayerIds.speciesBins.length : !(state.mapLayerIds.groupBins || []).length;
  const fromZoom = (state.manifest?.layers.occurrence_bins_max_zoom ?? 8) + 1;
  const zoomNote = oldBuild && state.mapInstance && state.mapInstance.getZoom() < fromZoom
    ? ` This map was built before colors were added for zoomed-out views: dots take their colors from zoom ${fromZoom}.` : "";
  const where = counted ? "in view" : "in this map";
  const caption = dots.mode !== "family"
    ? `The 10 most recorded ${dotNoun(dots.mode, true)} ${where} have colors; numbers are records ${where}.${dots.auto ? " They follow the zoom." : ""}`
    : `Numbers are records ${where}.`;
  box.innerHTML = `<p class="muted-note dot-key-caption">${caption} Click one to show only it.${zoomNote}</p>
    <ul class="dot-key-list">${onlyRow}${top.map(item).join("")}${restLine}</ul>
    ${dots.only ? `<button type="button" class="btn btn-small btn-ghost" data-dot-group="*">Show all</button>` : ""}`;
}

function bindControls(): void {
  getEl("toggle-livebearers")?.addEventListener("change", (e: any) => setLivebearersHidden(Boolean(e.target.checked)));
  bindLocalitySearch();
  bindMapKey(); // 2026-12-13
  document.addEventListener("click", (e: any) => { if (e.target?.closest?.("[data-choose-map]")) openMapPicker(); });
  // 2026-12-13: family and genus in a species' taxonomy block open that taxon on the map
  document.addEventListener("click", (e: any) => {
    const b = e.target && e.target.closest ? e.target.closest("[data-taxo]") : null;
    if (!b) return;
    const [kind, label] = String(b.getAttribute("data-taxo")).split("|");
    const entry = state.taxonEntries.find((x) => x.kind === kind && x.label === label);
    if (!entry) return;
    e.preventDefault();
    applySelection(entry);
  });
  bindSpeciesPageLinks();
  bindReportLinksToHost(); // 2026-12-18
  getEl("dot-mode")?.addEventListener("change", (e: any) => {
    setDotMode(String(e.target.value || "one"));
  });
  getEl("dot-key")?.addEventListener("click", (e: any) => {
    const btn = e.target && e.target.closest ? e.target.closest("[data-dot-group]") : null;
    if (!btn) return;
    const label = btn.getAttribute("data-dot-group") || "";
    dots.only = label === "*" || label === dots.only ? "" : label;
    syncMapFiltersAndLayers();
    dotsFollowZoom();
  });
  const toggleBasins = getEl("toggle-basins");
  const toggleOcc = getEl("toggle-occurrences");
  const toggleApp = getEl("toggle-approved");
  const selectMetric = getEl("select-metric");
  const filterSpecies = getEl("filter-species");
  const yearMin = getEl("filter-year-min");
  const yearMax = getEl("filter-year-max");

  if (toggleBasins) {
    toggleBasins.addEventListener("change", () => {
      state.showBasins = Boolean(toggleBasins.checked);
      syncMapFiltersAndLayers();
    });
  }
  if (toggleOcc) {
    toggleOcc.addEventListener("change", () => {
      if (toggleOcc.checked && onOpeningView() && !embedMode && state.datasets.length > 1) { // whose dots? the visitor says
        toggleOcc.checked = false;
        openMapPicker();
        return;
      }
      state.showOccurrences = Boolean(toggleOcc.checked);
      syncMapFiltersAndLayers();
    });
  }
  if (toggleApp) {
    toggleApp.addEventListener("change", () => {
      state.showApproved = Boolean(toggleApp.checked);
      syncMapFiltersAndLayers();
    });
  }
  if (selectMetric) {
    selectMetric.addEventListener("change", () => {
      stillTogether = onOpeningView();
      state.selectedMetric = selectMetric.value;
      legendFocus = null; // 2026-12-20
      // 2026-12-13: a colouring chosen while the basin fill is set (nearly) see-through would not show: bring it back
      if (metricById(state.selectedMetric).kind !== "none" || selectedMonthly()) {
        if (state.opacity.basins < 0.15) {
          state.opacity.basins = defaultOpacity().basins;
          applyOpacity();
          renderOpacityControls();
          scheduleUrlSync();
        }
      }
      stopPlayback();
      syncMapFiltersAndLayers();
      updateChoropleth();
      renderClimateControls();
    });
    setupLayerPicker(selectMetric); // 2026-12-20
  }
  const selectLevel = getEl("select-basin-level");
  if (selectLevel) {
    selectLevel.addEventListener("change", () => {
      state.levelMode = selectLevel.value || "auto";
      try {
        if (!embedMode) window.localStorage.setItem("bm.levels", state.levelMode); // 2026-12-23: an embed's choice stays put
      } catch (_err) {
        // Storage unavailable: the choice lasts for this visit.
      }
      syncMapFiltersAndLayers();
      updateChoropleth();
    });
  }
  if (filterSpecies) {
    filterSpecies.addEventListener("change", () => {
      state.selectedSpecies = filterSpecies.value;
      syncMapFiltersAndLayers();
    });
  }
  // 2026-12-25: the box just changed counts; if the other one contradicts it, that end opens ("1990" over "1950": since 1990)
  const readYears = (from: boolean) => {
    [state.minYear, state.maxYear] = yearRange(yearMin?.value, yearMax?.value, releaseYears, from);
    if (yearMin) yearMin.value = String(state.minYear);
    if (yearMax) yearMax.value = String(state.maxYear);
    syncMapFiltersAndLayers();
    renderFilterChips();
  };
  yearMin?.addEventListener("change", () => readYears(true));
  yearMax?.addEventListener("change", () => readYears(false));
}

// ------------------------------------------------------------------------------------------------
// Stage 9: taxon search, species key, grouped tooltips, basemaps, datasets
// ------------------------------------------------------------------------------------------------

// --- 2026-12-13: clicking dots -----------------------------------------------------------------------------

const DOT_GRACE_MOUSE = 8;
const RECORDS_LOADING_AFTER_MS = 600;
const DOT_GRACE_TOUCH = 14;
let dotPopup: any = null;

/** The box searched for dots around a click: a few pixels each way, more on touch screens. */
function dotBox(pt: any, most = Infinity): any {
  const grace = Math.min(most, dotMargin(state.mapInstance ? state.mapInstance.getZoom() : 9, dotGrace() === DOT_GRACE_TOUCH));
  return [[pt.x - grace, pt.y - grace], [pt.x + grace, pt.y + grace]];
}

/** Pixels around a dot or marker that still count as a click on it: more on touch screens. */
function dotGrace(): number {
  try { if (window.matchMedia("(pointer: coarse)").matches) return DOT_GRACE_TOUCH; } catch (_err) { /* old browsers */ }
  return DOT_GRACE_MOUSE;
}

/** 2026-12-21: is this click on a visible host marker or points-file marker? Worked out once per click. */
function onHostPoint(map: any, e: any): boolean {
  const ev = e && e.originalEvent;
  if (ev?.bmPointEditing || hostPointEditActive(map)) return true;
  if (ev && typeof ev.bmHostPoint === "boolean") return ev.bmHostPoint;
  const hit = Boolean(e && e.point && [HOST_LAYER, POINTS_LAYER].some((id) => pointLayerHit(map, id, e.point, dotGrace())));
  if (ev) ev.bmHostPoint = hit;
  return hit;
}

/** 2026-12-14: a record its publisher states as introduced (feature property establishmentMeans). */
function isIntroducedRecord(p: any): boolean {
  return /introduced|invasive|naturali[sz]ed|managed|vagrant/i.test(String((p && p.establishmentMeans) || ""));
}

/** Dots found around a click, nearest first. */
function nearestDots(map: any, feats: any[], pt: any): any[] {
  const dist = (f: any) => {
    const c = f.geometry && f.geometry.type === "Point" ? f.geometry.coordinates : null;
    if (!c) return 1e9;
    const q = map.project(c);
    return (q.x - pt.x) ** 2 + (q.y - pt.y) ** 2;
  };
  return feats.map((f) => [dist(f), f] as [number, any]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}

/** A rendered circle colour (MapLibre gives a Color with r, g, b from 0 to 1) as CSS. */
function renderedColour(f: any, fallback: string): string {
  const c = f && f.layer && f.layer.paint ? f.layer.paint["circle-color"] : null;
  if (typeof c === "string") return c;
  if (c && typeof c.r === "number") return `rgb(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)})`;
  return fallback;
}

/** The river basin drawn at a point of the map, or null (none there, or the basins are switched off). */
function basinAt(map: any, pt: any): { props: any; level: string } | null {
  const level = activeLevelKey();
  const fills = (state.levelLayers[level]?.fill || []).filter((id: string) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
  const f = fills.length ? map.queryRenderedFeatures(pt, { layers: fills })[0] : null;
  return f && f.properties && f.properties.hybas_id ? { props: f.properties, level } : null;
}

/** 2026-12-22: the keys lie over the map's own boxes: move the map up a little when the list would open behind one. */
function clearOfKeys(map: any, el: HTMLElement): void {
  const p = el.getBoundingClientRect();
  let up = 0;
  for (const over of [getEl("hud-legend"), getEl("hud-dotkey"), document.querySelector("body.sheet .inspector[data-sheet='half']")]) { // the details of a phone too
    const k = over?.getBoundingClientRect();
    if (k && k.width && k.height && p.right > k.left && p.left < k.right && p.bottom > k.top && p.top < k.bottom) up = Math.max(up, p.bottom - k.top + 8);
  }
  // phones: the map's buttons lie over a box at the top or the right, and hid its heading and its ✕
  const tools = window.innerWidth <= 700 && !embedMode ? [...document.querySelectorAll(".map-tools, .place-bar.filter-chips > *")].map((x) => x.getBoundingClientRect()).filter((r) => r.width && r.height) : [];
  const down = tools.length ? Math.max(...tools.map((r) => r.bottom)) + 6 - p.top : 0;
  const zoom = tools.length ? map.getContainer().querySelector(".maplibregl-ctrl-top-right")?.getBoundingClientRect() : null;
  const side = zoom && zoom.width && p.top + Math.max(0, down) < zoom.bottom ? Math.min(p.right + 6 - zoom.left, p.left - 4) : 0;
  if (down > 0 || side > 0) { map.panBy([Math.max(0, side), -Math.max(0, down)], { duration: 250 }); return; }
  up = Math.min(up, p.top - map.getContainer().getBoundingClientRect().top - 4); // its buttons, at the top, stay on the map
  if (up > 0) map.panBy([0, up], { duration: 250 });
}

let recordTile: ((z: number, x: number, y: number) => Promise<Uint8Array | null>) | null = null; // set with the map

/** 2026-12-27 (owner): a clicked dot names its species whatever the dots are coloured by. Embeds that were there before keep
 *  their clicks; one whose address asks for the automatic view (dc=auto) has these. */
function dotsNameSpecies(): boolean {
  return state.useSpeciesKey && state.mapLayerIds.speciesBins.length > 0 && (!embedMode || dots.auto);
}

/** Records per species of overview dots that carry only a genus or a count (dotspecies.ts); null when they cannot be read. */
async function speciesOfDots(map: any, feats: any[], kind: "count" | "group"): Promise<Map<string, number> | null> {
  if (!recordTile) return null;
  const last = recordsFromZoom() - 1;
  const tileZoom = Math.min(Math.floor(map.getZoom()), last);
  const layers: any = state.manifest?.layers;
  const gone = livebearersHidden() ? new Set(livebearerSet().keys) : null;
  const out = new Map<string, number>();
  const tiles = new Map<string, Promise<Uint8Array | null>>();
  const read = new Set<string>();
  try {
    for (const f of feats) {
      const p = f.properties || {};
      const cell = cellOfDot(f.geometry.coordinates[0], f.geometry.coordinates[1], tileZoom, kind, last);
      const id = `${cell.z}/${cell.x}/${cell.y}`;
      if (!tiles.has(id)) tiles.set(id, recordTile(cell.z, cell.x, cell.y));
      const same = (q: any) => {
        if (["cc", "adm1"].some((k) => p[k] && q[k] && p[k] !== q[k])) return false;
        const row = q.speciesKey ? state.rowByKey.get(String(q.speciesKey)) : null;
        if (gone && gone.has(String(q.speciesKey))) return false;
        if (kind === "count") return true;
        return Boolean(row) && (!p.family || row.family === p.family) && (!p.genus || (row.genus || String(row.name).split(" ")[0]) === p.genus);
      };
      const found = speciesInCell((await tiles.get(id)) || null, cell, layers.species_bins?.source_layer || "species_bins", same);
      const where = `${id}/${cell.x0}/${cell.y0}`; // two dots inside one wider cell: its species count once
      for (const [k, n] of found) {
        if (!k || read.has(`${where}/${k}`)) continue;
        read.add(`${where}/${k}`);
        out.set(k, (out.get(k) || 0) + n);
      }
    }
  } catch (_err) {
    return null;
  }
  return out.size ? out : null;
}

const DOT_LIST_MAX = 40; // the list scrolls

/** The pinned list for summary dots: species (or family/genus) at that spot, with links and "Zoom to records".
 *  `species`: for dots that carry no species, the lookup that replaces their genera by species. */
function showDotPopup(map: any, maplibre: any, feats: any[], at: any, recordsZoom: number, basin: { props: any; level: string } | null, species: Promise<Map<string, number> | null> | null = null): void {
  const groups = new Map<string, any>();
  for (const f of feats) {
    const p = f.properties || {};
    const sk = p.speciesKey ? String(p.speciesKey) : "";
    const id = sk || (p.genus || p.family ? `${p.family || ""}|${p.genus || ""}` : String(p.scientificName || "?"));
    const row: any = sk ? state.rowByKey.get(sk) : null;
    const label = row ? row.name : p.scientificName ? String(p.scientificName) : p.genus ? String(p.genus) : String(p.family || "Unidentified");
    const sub = !sk && p.genus && p.family ? String(p.family) : "";
    const g = groups.get(id) || { key: sk, label, sub, colour: renderedColour(f, OCCURRENCE_COLOR), count: 0, row };
    g.count += Number(p.count || 1);
    groups.set(id, g);
  }
  const most = (list: any[]) => list.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const first = most([...groups.values()]);
  const total = first.reduce((t, g) => t + g.count, 0);
  const num = (n: number) => n.toLocaleString("en-US");
  const nameHtml = (g: any) => {
    const name = `<em>${escapeHtml(g.label)}</em>${g.sub ? ` <span class="muted">(${escapeHtml(g.sub)})</span>` : ""}${!embedMode && everydayName(g.row) ? ` <span class="muted">${escapeHtml(everydayName(g.row))}</span>` : ""}`;
    if (!g.key) return name;
    return g.row ? `<a href="#" data-dot-species="${escapeHtml(g.key)}" title="Species page">${name}</a>` : name;
  };
  if (dotPopup) dotPopup.remove();
  dotHoverTip?.remove();
  const popup = dotPopup = new maplibre.Popup({ closeButton: true, closeOnClick: true, offset: 10, className: "species-tip dot-pick", maxWidth: "280px" })
    .setLngLat(at);
  const draw = (list: any[], waiting: boolean) => {
    const one = dotsNameSpecies() && !waiting && list.length === 1 && list[0].row ? list[0] : null;
    const rich = dotsNameSpecies() && !waiting && list.length > 1 && list.every((g) => g.key);
    const shown = list.slice(0, rich ? DOT_LIST_MAX : 6); // 2026-12-22: was 10: a tall box hung down behind the key
    const head = one ? `<div class="tip-head"><em>${escapeHtml(one.label)}</em></div>${!embedMode && everydayName(one.row) ? `<div>${escapeHtml(everydayName(one.row))}</div>` : ""}<div class="muted">${num(total)} record${total === 1 ? "" : "s"} here</div>`
      : `<div class="tip-head">${num(total)} record${total === 1 ? "" : "s"} here${rich ? `, ${num(list.length)} species` : ""}</div>`;
    const rows = shown.filter((g) => g.label !== "Unidentified" || !waiting);
    const acts = `<div class="dot-pick-actions">${one ? `<button type="button" class="btn btn-small btn-primary" data-dot-species="${escapeHtml(one.key)}">Species page</button>` : ""}<button type="button" class="btn btn-small" data-dot-zoom>Zoom to records</button>
    ${basin ? `<button type="button" class="btn btn-small" data-dot-basin>Open this river basin</button>` : ""}</div>`; // under a list of species, which scrolls; above the genera of an embed
    popup.setHTML(`${head}
    ${rich ? "" : acts}
    ${one ? "" : `<ul class="tip-list${rich ? " tip-scroll" : ""}">${rows.map((g) => `<li><span class="key-dot" style="background:${escapeHtml(g.colour)}"></span>${nameHtml(g)} <span class="muted">×${num(g.count)}</span></li>`).join("")}</ul>
    ${list.length > shown.length ? `<div class="muted">and ${list.length - shown.length} more</div>` : ""}`}
    ${waiting ? `<div class="muted" role="status">Looking up the species…</div>`
      : rich && list.reduce((t, g) => t + g.count, 0) > total ? `<div class="muted">Counted with the dots right beside it.</div>` : ""}
    ${rich ? acts : ""}`); // 2026-12-22: the basin under a crowd of dots
    if (!popup.isOpen()) popup.addTo(map);
    const el = popup.getElement();
    clearOfKeys(map, el);
    el.querySelector("[data-dot-zoom]")?.addEventListener("click", () => {
      popup.remove();
      map.easeTo({ center: at, zoom: Math.max(map.getZoom() + 2, recordsZoom) });
    });
    el.querySelector("[data-dot-basin]")?.addEventListener("click", () => {
      popup.remove();
      if (basin) void loadAndRenderBasinShard(basin.props as BasinScalarProperties, basin.level);
    });
    el.querySelectorAll("[data-dot-species]").forEach((a: any) => a.addEventListener("click", (ev: any) => {
      ev.preventDefault();
      const row = state.rowByKey.get(String(a.getAttribute("data-dot-species")));
      if (row) { popup.remove(); openSpeciesReport(row, true); }
    }));
  };
  draw(first, Boolean(species));
  void species?.then((found) => {
    if (dotPopup !== popup || !popup.isOpen()) return;
    if (!found) { draw(first, false); return; }
    const colourOf = (row: any) => first.find((g) => g.sub === row?.family && g.label === (row?.genus || String(row?.name || "").split(" ")[0]))?.colour || first[0].colour;
    draw(most([...found].map(([key, count]) => {
      const row: any = state.rowByKey.get(key);
      return { key, row, label: row ? row.name : key, sub: "", count, colour: colourOf(row) };
    })), false);
  });
}

let dotHoverTip: any = null; // the label under the mouse, which a clicked record's box replaces

/** 2026-12-27: records at one spot are drawn as one dot, which carries only the first one's name. GBIF says which species are
 *  there today: records per species key of this map, or null (no answer, or filters are on that GBIF is not asked about). */
async function speciesAtSpot(map: any, feats: any[]): Promise<Map<string, number> | null> {
  if (recordsFiltered()) return null;
  const pts = feats.map((f) => f.geometry?.coordinates).filter((c) => Array.isArray(c) && c.length === 2);
  if (!pts.length) return null;
  const zoom = Math.min(Math.floor(map.getZoom()), Number((state.manifest?.layers.occurrences as any)?.max_zoom ?? 14));
  const ranges = pts.map(([lon, lat]) => spotRange(lon, lat, zoom));
  const span = (k: "lat" | "lon") => { const v = ranges.flatMap((r) => r[k].split(",").map(Number)); return `${Math.min(...v)},${Math.max(...v)}`; };
  const q: [string, string][] = [...taxonParams(indexTaxo.root?.key, state.keyType), ["hasCoordinate", "true"], ["hasGeospatialIssue", "false"], ["occurrenceStatus", "PRESENT"],
    ["decimalLatitude", span("lat")], ["decimalLongitude", span("lon")]];
  if (state.keyType === "col" && !q.some(([k]) => k === "checklistKey")) q.unshift(["checklistKey", COL_XR_CHECKLIST]);
  const json: any = await gbifJson(searchUrl(facetParams(q, "speciesKey", 300))).catch(() => null);
  const chosen = state.keyEntries.length ? new Set(state.keyEntries.filter((k) => !state.hiddenSpecies.has(k.key)).map((k) => String(k.key))) : null;
  const gone = livebearersHidden() ? new Set(livebearerSet().keys) : null;
  const found = facetCounts(json, "speciesKey").filter((c) => state.rowByKey.has(c.name) && (!chosen || chosen.has(c.name)) && !(gone && gone.has(c.name)));
  return found.length ? new Map(found.map((c) => [c.name, c.count])) : null;
}

/** 2026-12-22: at a clicked record: its species with a button to the species page, or each species when several share the spot. */
function showRecordPopup(map: any, maplibre: any, feats: any[], at: any): void {
  if (dotPopup) dotPopup.remove();
  dotHoverTip?.remove();
  const seen = new Map<string, any>();
  for (const f of feats) {
    const p = f.properties || {};
    const row = occurrenceRow(p);
    const id = row ? String(row.key) : String(p.scientificName || "?");
    const g = seen.get(id) || { row, name: row ? row.name : String(p.scientificName || "Unidentified"), count: 0, date: String(p.eventDate || "").slice(0, 10) };
    g.count += Number(p.count || 1);
    seen.set(id, g);
  }
  const drawn = [...seen.values()];
  const total = drawn.reduce((t, g) => t + g.count, 0);
  const num = (n: any) => escapeHtml(Number(n).toLocaleString("en-US"));
  const link = (g: any, inner: string, cls: string) => (g.row ? `<a href="#" class="${cls}" data-rec-species="${escapeHtml(String(g.row.key))}">${inner}</a>` : "");
  const popup = dotPopup = new maplibre.Popup({ closeButton: true, closeOnClick: true, offset: 10, className: "species-tip dot-pick rec-pick", maxWidth: "280px", focusAfterOpen: false })
    .setLngLat(at);
  // stacked: some of the dots stand for more records than the ones named. today: the list is GBIF's.
  const draw = (list: any[], note: string, today: boolean) => {
    const one = list.length === 1 ? list[0] : null;
    const genus = one && !one.row ? String(one.name).split(" ")[0] : "";
    const known = genus && state.speciesRows.some((r: any) => String(r.name || "").startsWith(`${genus} `));
    popup.setHTML(one
      ? `<div class="tip-head"><em>${escapeHtml(one.name)}</em></div>${!embedMode && everydayName(one.row) ? `<div>${escapeHtml(everydayName(one.row))}</div>` : ""}
      <div class="muted">${total > 1 ? `${num(total)} records here` : one.date ? `Recorded ${escapeHtml(one.date)}` : "1 record, no date"}${one.row ? "" : ". No species of this map is given."}</div>
      ${one.row ? `<div class="dot-pick-actions">${link(one, "Species page", "btn btn-small btn-primary")}</div>`
        : known ? `<div class="dot-pick-actions"><a class="btn btn-small btn-primary" href="${escapeHtml(genusUrl(genus))}">Species of <em>${escapeHtml(genus)}</em></a></div>` : ""}${note}`
      : `<div class="tip-head">${today ? `${num(list.length)} species at this spot` : `${num(total)} records here. Species pages:`}</div>
      <ul class="tip-list tip-scroll">${list.slice(0, DOT_LIST_MAX).map((g) => `<li>${link(g, `<em>${escapeHtml(g.name)}</em>`, "") || `<em>${escapeHtml(g.name)}</em>`} <span class="muted">×${num(g.count)}</span></li>`).join("")}</ul>
      ${list.length > DOT_LIST_MAX ? `<div class="muted">and ${num(list.length - DOT_LIST_MAX)} more</div>` : ""}${note}`);
    if (!popup.isOpen()) popup.addTo(map);
    const el = popup.getElement();
    clearOfKeys(map, el);
    el.querySelectorAll("[data-rec-species]").forEach((a: any) => a.addEventListener("click", (ev: any) => {
      ev.preventDefault();
      const row = state.rowByKey.get(String(a.getAttribute("data-rec-species")));
      if (row) { popup.remove(); openSpeciesReport(row, true); }
    }));
  };
  const muted = (text: string) => `<div class="muted" role="status">${text}</div>`;
  const stacked = state.useSpeciesKey && feats.some((f) => Number(f.properties?.count || 1) > 1);
  draw(drawn, stacked ? muted("Looking for other species at this spot…") : "", false);
  if (!stacked) return;
  void speciesAtSpot(map, feats).then((found) => {
    if (dotPopup !== popup || !popup.isOpen()) return;
    if (!found) { draw(drawn, muted("The map names one record of each dot: other species may be among the rest."), false); return; }
    for (const g of drawn) if (g.row && !found.has(String(g.row.key))) found.set(String(g.row.key), g.count);
    const list = [...found].map(([key, count]) => { const row = state.rowByKey.get(key); return { row, name: row.name, count, date: "" }; }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    draw(list.length > 1 ? list : drawn, list.length > 1 ? muted("Records on GBIF today") : "", list.length > 1);
  });
}

function attachSpeciesTooltip(map: any, maplibre: any, layerIds: string[]): void {
  const popup = new maplibre.Popup({ closeButton: false, closeOnClick: false, offset: 10, className: "species-tip" });
  dotHoverTip = popup;
  const onMove = (e: any) => {
    if (dotPopup && dotPopup.isOpen()) { popup.remove(); return; } // 2026-12-13: the pinned list is showing
    const layers = layerIds.filter((id) => map.getLayer(id));
    const feats = layers.length ? map.queryRenderedFeatures(dotBox(e.point, 6), { layers }) : [];
    if (!feats.length) {
      popup.remove();
      map.getCanvas().style.cursor = "";
      return;
    }
    map.getCanvas().style.cursor = "pointer";
    const groups = groupBySpecies(feats, state.keyEntries).slice(0, 8);
    const total = groups.reduce((acc: number, g: any) => acc + g.count, 0);
    const rows = groups
      .map((g: any) => `<li><span class="key-dot" style="background:${g.color}">${escapeHtml(g.letter)}</span><em>${escapeHtml(g.label)}</em> <span class="muted">×${g.count}</span></li>`)
      .join("");
    popup.setHTML(`<div class="tip-head">${total} record${total === 1 ? "" : "s"} here</div><ul class="tip-list">${rows}</ul>`);
    placeHoverLabel(map, popup, e);
  };
  map.on("mousemove", onMove);
  map.on("mouseout", () => popup.remove());
}

/** 2026-12-24: shows a hover label on a side of the pointer where it covers none of the map's own cards and buttons (in a
 *  short embed it lay over the legend). False, and MapLibre's own choice of side, when there is no such side. */
function placeHoverLabel(map: any, tip: any, e: any): boolean {
  tip.options.anchor = undefined;
  tip.setLngLat(e.lngLat);
  if (!tip.isOpen()) tip.addTo(map);
  const box = map.getContainer().getBoundingClientRect();
  const el = tip.getElement();
  if (!el || !box.width) return true;
  const inTheWay = [...document.querySelectorAll("#hud-legend, #hud-dotkey, #hud-fold, #hud-unfold, #embed-bar, .maplibregl-ctrl-top-right > .maplibregl-ctrl")]
    .map((x) => x.getBoundingClientRect()).filter((r) => r.width && r.height)
    .map((r) => ({ left: r.left - box.left, top: r.top - box.top, right: r.right - box.left, bottom: r.bottom - box.top }));
  const side = freeLabelSide(e.point, { width: el.offsetWidth, height: el.offsetHeight }, { width: box.width, height: box.height }, inTheWay);
  if (!side) return false;
  tip.options.anchor = side;
  tip.setLngLat(e.lngLat);
  return true;
}

/** 2026-12-22: the river basin under a mouse gets a bright outline and a small label saying what a click does. The dots,
 *  a host's markers and (for the label) rivers, lakes and springs keep their own. No mouse, no hover: touch screens skip it. */
function attachBasinHover(map: any, maplibre: any, pointLayerIds: string[]): void {
  try { if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return; } catch (_err) { return; }
  const tip = new maplibre.Popup({ closeButton: false, closeOnClick: false, offset: 14, className: "species-tip basin-tip" });
  let key = "";
  let marked: any[] = [];
  let last: any = null;
  let frame = 0;
  const clear = () => {
    for (const m of marked) if (map.getSource(m.source)) map.removeFeatureState(m, "hover");
    marked = [];
    if (key) map.getCanvas().style.cursor = "";
    key = "";
    tip.remove();
  };
  const shown = (id: string) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none";
  /** One outline layer per tile source of a level, added when first needed; it draws only the marked basin. */
  const outline = (level: string) => {
    const before = state.mapLayerIds.occurrences.find((id: string) => map.getLayer(id));
    for (const fillId of state.levelLayers[level]?.fill || []) {
      const layer = map.getLayer(fillId);
      const id = `basin-hover-${fillId}`;
      if (!layer || map.getLayer(id)) continue;
      map.addLayer({ id, type: "line", source: layer.source, "source-layer": layer.sourceLayer, ...partZoomProps(fillId),
        paint: { "line-color": "#f97316", "line-width": 2.2, "line-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 1, 0] } }, before);
    }
  };
  const run = () => {
    frame = 0;
    const e = last;
    if (!e || map.isMoving() || hostPointEditActive(map) || (dotPopup && dotPopup.isOpen())) { clear(); return; }
    const dots = pointLayerIds.filter(shown);
    if (dots.length && map.queryRenderedFeatures(dotBox(e.point), { layers: dots }).length) { clear(); return; }
    if ([HOST_LAYER, POINTS_LAYER].some((id) => pointLayerHit(map, id, e.point, dotGrace()))) {
      clear();
      map.getCanvas().style.cursor = "pointer"; // the pins are clickable too
      return;
    }
    const level = activeLevelKey();
    const fills = (state.levelLayers[level]?.fill || []).filter(shown);
    const f = fills.length ? map.queryRenderedFeatures(e.point, { layers: fills })[0] : null;
    if (!f || !f.properties || !f.properties.hybas_id) { clear(); return; }
    const id = String(f.properties.hybas_id);
    if (key !== `${level}:${id}`) {
      clear();
      key = `${level}:${id}`;
      outline(level);
      marked = [...new Set(fills.map((x: string) => map.getLayer(x)))].map((l: any) => ({ source: l.source, sourceLayer: l.sourceLayer, id }));
      for (const m of marked) map.setFeatureState(m, { hover: true });
      if (!embedCompact) {
        const label = () => tip.setHTML(`<strong>${escapeHtml(basinHeading(withBasinName(basinNames, f.properties).basin_name))}</strong><div class="muted">${escapeHtml(hoverHint(recordedIn(f.properties, level)))}</div>`);
        label();
        void Promise.all([loadWorldNames(), northAmerican(id) ? loadHucNames(level) : null]).then(() => { if (key === `${level}:${id}`) label(); });
      }
    }
    map.getCanvas().style.cursor = "pointer";
    const other = ["rivers-line", "lakes-fill", "springs-dot"].filter(shown);
    const open = state.report && state.report.kind === "basin" && String(state.report.props?.hybas_id) === id; // its card says it all
    if (embedCompact || open || (other.length && map.queryRenderedFeatures(e.point, { layers: other }).length)) { tip.remove(); return; }
    // 2026-12-24: beside the legend, the bar and the buttons, never over them; with no free side the outline says it alone
    if (!placeHoverLabel(map, tip, e)) tip.remove();
  };
  map.on("mousemove", (e: any) => { last = e; if (!frame) frame = requestAnimationFrame(run); });
  map.on("mouseout", () => { last = null; clear(); });
  map.on("movestart", clear);
  map.on("click", () => { tip.remove(); });
}

function selectedRows(): SpeciesRow[] {
  if (!state.selection) return [];
  const keys = new Set<any>(state.selection.speciesKeys);
  return state.speciesRows.filter((r) => keys.has(r.key));
}

/**
 * The dot key's entries for the selection. A large family, or several groups from a link, is coloured by genus
 * (letters cannot tell more than a dozen colours apart). 2026-12-19: with records in one place only, the place's
 * species decide: when no more than MAX_KEY_SPECIES of the selection's species have records there, each gets its own
 * letter and colour, most recorded there first (a host's Panama map of Rivulidae had shown "Cynodonichthys + 1 other
 * genera" for 14 species); the selection's other species keep entries, grey and unlettered, for the map's filter.
 */
function buildKeyEntries(): void {
  const entry = state.selection;
  if (!entry) { state.keyEntries = []; return; }
  const rows = selectedRows();
  const asked = askedColouring();
  const pc = placeCounts();
  if (pc && asked !== "genus") {
    const inPlace = rows.filter((r) => (pc.get(String(r.key)) || 0) > 0).length;
    if (inPlace && (inPlace <= MAX_KEY_SPECIES || asked === "species")) {
      state.keyEntries = assignSpeciesKeyHere(rows, pc, state.synonyms);
      return;
    }
  }
  if (selectionColouring(rows) === "genus") state.keyEntries = assignGenusKey(rows, state.synonyms);
  else if (!pc && keyFollowsView(rows)) state.keyEntries = assignSpeciesKeyHere(rows, mapView.counts || new Map(), state.synonyms);
  else state.keyEntries = assignSpeciesKey(rows, state.synonyms);
}

/** 2026-12-26: genus or species when the reader (or the link) chose it in "Colour dots by", else "". */
function askedColouring(): string {
  if (dots.auto) return dots.mode === "species" ? "species" : ""; // 2026-12-27: close up, a large family too is told apart
  return dots.chosen && (dots.mode === "genus" || dots.mode === "species") ? dots.mode : "";
}

function selectionColouring(rows: SpeciesRow[], asked = askedColouring()): "genus" | "species" {
  const entry: any = state.selection;
  return keyColouring(entry?.taxaFromLink ? "family" : String(entry?.kind || ""), rows, asked);
}

/** 2026-12-26: by species as asked, with more species than letters: the ones on screen get them. */
function keyFollowsView(rows: SpeciesRow[]): boolean {
  return askedColouring() === "species" && rows.length > MAX_KEY_SPECIES;
}

/** The key again, after another choice or another view: true when its colours changed. */
function rebuildKey(): boolean {
  const looks = () => state.keyEntries.map((k) => `${k.key}${k.letter}${k.color}`).join("|");
  const before = looks();
  buildKeyEntries();
  if (looks() === before) return false;
  renderSpeciesKey();
  syncMapFiltersAndLayers();
  return true;
}

function applySelection(entry: TaxonEntry | null): void {
  if (entry) leaveOpeningView();
  if (!(entry as any)?.fromSpeciesLink) { endLinkedOverlays(); linkNote(""); }
  if (areasShown && !(entry && entry.kind === "species" && String(entry.speciesKeys[0]) === areasShown.key)) clearAreas();
  state.selection = entry;
  state.hiddenSpecies = new Set<any>();
  mapView.counts = null; // the last selection's
  mapView.sig = "";
  buildKeyEntries();
  keyView.counts = null;
  if (keyView.on && entry) void refreshKeyInView();
  const input = getEl("taxon-search");
  if (input) input.value = entry ? entry.label : "";
  if (entry && !embedMode) revealPanel("right"); // 2026-12-13: the taxon card is first in the right panel
  renderSpeciesKey();
  syncMapFiltersAndLayers();
  if (entry) fitToSelection();
}

/** Where the whole map is shown: its home (map-views.json, data-pipeline/basin_maps.py) when a few far-off records would
 *  open it on an ocean, else all its records. */
let mapViews: any = null;
let mapViewsLoad: Promise<any> | null = null;
function wholeMapBox(opening = false): number[] | null {
  const own = mapViews?.schema === "basinmap-map-views/1" ? mapViews.maps?.[state.dataset?.id || "default"] : null;
  if (Array.isArray(own) && own[0] === state.manifest?.current_version) {
    const box = (opening && window.innerWidth <= 700 && own[2]) || own[1]; // a phone opens on one part of the world
    if (Array.isArray(box) && box.length === 4) return box;
  }
  return (state.manifest as any)?.spatial_coverage?.bbox || null;
}

/** 2026-12-13: back to the records after wandering off: the species shown, else all of this map's records. */
function fitRecords(): void {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return;
  const own: any = state.selection ? (state.selection as any).bbox : null;
  const sel = state.selection ? speciesFitBox(selectedRows(), own) : null; // 2026-12-19
  const all: any = wholeMapBox();
  const bb = sel || (Array.isArray(all) && all.length === 4 ? all : null);
  if (!bb) return;
  const pad = bb[0] === bb[2] && bb[1] === bb[3] ? 0.5 : 0;
  map.fitBounds([[bb[0] - pad, bb[1] - pad], [bb[2] + pad, bb[3] + pad]], { padding: 48, maxZoom: nearestFor(state.selection), duration: 800 });
}

/** The layers of this map's own record dots that are switched on. */
function recordLayersShown(map: any): string[] {
  const ids: any = state.mapLayerIds;
  return [...ids.occurrences, ...(ids.speciesBins || []), ...(ids.groupBins || []), ...(ids.bins || [])]
    .filter((id: string) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
}

/** 2026-12-26: "Drawing the river basins…" from the first moment until they are drawn: before, an empty blue map.
 *  2026-12-27: until all in view are, not some: they come tile by tile, and southern Africa and Australia, still white, looked cut off. */
function watchBasinsLoading(map: any): void {
  const el = getEl("basins-loading");
  if (!el || embedMode) return;
  const began = performance.now();
  const tick = () => {
    if (el.classList.contains("hidden")) return;
    const ids = (state.mapLayerIds.basinsFill || []).filter((id: string) => map.getLayer(id));
    let drawn = !state.showBasins; // switched off by the address: nothing to wait for
    if (ids.length && !drawn) try { drawn = (map.queryRenderedFeatures({ layers: ids }).length > 0 && ids.every((id: string) => map.isSourceLoaded(map.getLayer(id).source))) || (map.loaded() && map.areTilesLoaded()); } catch (_err) { /* the style is being changed */ }
    const waited = performance.now() - began;
    if (drawn || waited > 60000) { el.classList.add("hidden"); return; }
    if (waited > 10000) el.textContent = "Still drawing the river basins. A slow connection takes longer.";
    setTimeout(tick, 250);
  };
  tick();
}

/** Whether dots for the place on screen are still on their way. */
function recordsLoading(map: any): boolean {
  if (state.showOccurrences === false) return false;
  try {
    return [...new Set(recordLayersShown(map).map((id) => map.getLayer(id).source))].some((src: any) => !map.isSourceLoaded(src));
  } catch (_err) { return false; } // the style is being changed
}

/** 2026-12-22: "Loading records…" while the dots come in, so a half-filled map does not look like missing data. Only
 *  after a moment: a quick map would flash it at every move. */
function watchRecordsLoading(map: any): void {
  const el = getEl("records-loading");
  if (!el || embedMode) return;
  let timer: any = null;
  const tick = () => {
    const busy = recordsLoading(map);
    el.classList.toggle("hidden", !busy);
    timer = busy ? setTimeout(tick, 200) : null;
    if (!busy) checkRecordsAway();
  };
  map.on("sourcedataloading", () => { if (!timer) timer = setTimeout(tick, RECORDS_LOADING_AFTER_MS); });
}

// 2026-12-13: "No records in view · Back to the records" when the view has none of the records shown
let awayDirty = false;
let awayTimer: any = null;
function checkRecordsAway(): void {
  const map = state.mapInstance;
  const pill = getEl("records-away");
  if (!map || !pill) return;
  const layers = recordLayersShown(map);
  if (filteredTooFarOut()) { pill.classList.add("hidden"); return; } // the chips say to zoom in
  if (recordsLoading(map)) { pill.classList.add("hidden"); return; } // 2026-12-22: not known yet; asked again once they are in
  let n = 1;
  if (state.showOccurrences !== false && layers.length) {
    try { n = map.queryRenderedFeatures({ layers }).length; } catch (_err) { n = 1; }
  }
  const none = Boolean(state.selection) && selectedRows().length > 0 && !selectedRows().some((r) => Number(r.occurrence_count) > 0); // nothing to go back to
  pill.classList.toggle("hidden", n > 0 || embedMode || none);
}

/** A map button (under zoom and full screen) that runs fitRecords. */
function fitRecordsControl(): any {
  let box: HTMLElement | null = null;
  return {
    onAdd() {
      box = document.createElement("div");
      box.className = "maplibregl-ctrl maplibregl-ctrl-group";
      box.innerHTML = `<button type="button" class="fit-records-btn" id="fit-records" title="Back to the records (of the species shown, or of the whole map)" aria-label="Fit the map to the records">
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" fill="none" stroke="currentColor" stroke-width="1.6"/>
        <circle cx="8" cy="9" r="1.6" fill="currentColor"/><circle cx="12.5" cy="8" r="1.6" fill="currentColor"/><circle cx="10" cy="12.5" r="1.6" fill="currentColor"/></svg></button>`;
      box.querySelector("button")!.addEventListener("click", () => fitRecords());
      return box;
    },
    onRemove() { box?.remove(); box = null; },
  };
}

/** 2026-12-13: when the browser drops the map's graphics (it can when graphics memory runs out: 3D terrain,
 * hillshade and many small catchments at once), say so and offer a reload that keeps the view, instead of a
 * blank map that ignores every click. */
function watchGraphics(map: any): void {
  const host = map.getContainer ? map.getContainer() : null;
  if (!host) return;
  map.on("webglcontextlost", () => {
    if (getEl("map-lost")) return;
    const box = document.createElement("div");
    box.id = "map-lost";
    box.className = "map-lost";
    box.setAttribute("role", "alert");
    box.innerHTML = `<p><strong>The map's graphics stopped.</strong> The browser ran out of graphics memory${state.terrain3d || state.hillshade ? " (3D terrain and hillshade use the most)" : ""}.</p>
      <button type="button" class="btn btn-primary" id="map-lost-reload">Reload the map</button>
      <p class="muted-note">Your view, map and search are kept.${state.terrain3d ? " 3D terrain is switched off on reload." : ""}</p>`;
    host.appendChild(box);
    getEl("map-lost-reload")?.addEventListener("click", () => {
      state.terrain3d = false; // the heaviest layer: leave it off after a graphics failure
      try { window.history.replaceState(window.history.state, "", viewLink(!getEl("report-drawer")?.classList.contains("hidden"), embedMode, true)); } catch (_e) { /* keep */ }
      window.location.reload();
    });
  });
  map.on("webglcontextrestored", () => getEl("map-lost")?.remove());
}

function fitToSelection(): void {
  const map = state.mapInstance;
  if (!state.usingMapLibre || !map) return;
  if (!state.viewReady && !reportFromAddress && (openedOnHostPoints || state.initialView.camera || (state.initialView.place && state.initialView.place.length))) return; // 2026-12-24: the address sets the view
  // Only move when the release knows where the selection occurs (species_index bbox, Stage 9 builds);
  // falling back to the whole release extent would zoom the user out of the area they are studying.
  const own: any = state.selection ? (state.selection as any).bbox : null; // country or basin selections
  const bb = state.selection ? speciesFitBox(selectedRows(), own) : null; // 2026-12-19
  if (!bb) return;
  const pad = bb[0] === bb[2] && bb[1] === bb[3] ? 0.5 : 0;
  map.fitBounds([[bb[0] - pad, bb[1] - pad], [bb[2] + pad, bb[3] + pad]], { padding: 48, maxZoom: nearestFor(state.selection), duration: fitTime() });
}

// --- Stage 11: species facts, reference links and environment tags ---------------------------

function speciesRowFor(key: any): any {
  return state.rowByKey.get(String(key)) || null;
}

function envChips(env: any): string {
  const labels = environmentLabels(env);
  return labels.length ? ` <span class="env-chips">${labels.map((l) => `<span class="env-chip env-${escapeHtml(l.toLowerCase())}">${escapeHtml(l)}</span>`).join("")}</span>` : "";
}

function envChipsFor(entry: TaxonEntry): string {
  if (entry.kind !== "species" && entry.kind !== "synonym" && entry.kind !== "common") return "";
  const row = entry.speciesKeys.length === 1 ? speciesRowFor(entry.speciesKeys[0]) : null;
  return row ? envChips(row.environment) : "";
}

/** `of`: the species' own group in a list over every map: a crayfish on the carp map's list has no FishBase page. */
function referenceLinksHtml(key: any, name: string, max: number, of?: LifeSpecies): string {
  const row = speciesRowFor(key) || { key, name: String(name || "").split(" ").slice(0, 2).join(" ") };
  const links = speciesLinks(row, state.keyType, !of ? state.speciesGroup : of.group === "frog" ? "Amphibia" : NOT_FISH_GROUPS.has(of.group) ? "" : "Actinopterygii").slice(0, max);
  return links
    .map((l: any) => `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(l.label)} page for ${escapeHtml(row.name || name)}">${escapeHtml(l.label === "Catalogue of Life" ? "CoL" : l.label)}</a>`)
    .join(" · ");
}

function ccName(code: string): string {
  return countryName(code, navigator.language || "en");
}

/** GRIIS badge for a species in a basin (countries from the basin's records) or a country. */
function griisBadgeFor(key: any, countries: any, native = false): string {
  if (!state.griis) return "";
  const here = griisForCountries(state.griis, key, countries);
  // 2026-12-13: not listed for these countries, but introduced elsewhere on their continent: a regional hint
  return here.length ? griisBadgeHtml(here, ccName, escapeHtml, native) : griisElsewhereBadgeHtml(griisSameContinent(state.griis, key, countries), ccName, escapeHtml);
}

/** 2026-12-25: is a species wild in this basin (riverlife.ts)? Then a country's GRIIS listing speaks of other waters. */
const wildIn = (life: RiverLife | null | undefined): ((key: any) => boolean) => {
  const keys = new Set((life?.species || []).filter((s) => s.standing === "wild" && !unsure(s)).flatMap((s) => [s.key, ...s.joined.map((j) => j.key)]));
  return (key) => keys.has(String(key));
};

/** 2026-12-25: each species' own entry in the basin's list over every map, by today's key or an earlier one. */
const standingIn = (life: RiverLife | null | undefined): ((key: any) => LifeSpecies | undefined) => {
  const by = new Map((life?.species || []).flatMap((s) => [s.key, ...s.joined.map((j) => j.key)].map((k) => [k, s] as [string, LifeSpecies])));
  return (key) => by.get(String(key));
};
/** Its label in a report's list; doubtful records and sea fishes have their own badge there (doubtBadge). */
const reportBadge = (s: LifeSpecies | undefined): string => (s && counts(s) ? standingBadgeHtml(s, escapeHtml) : "");

/** 2026-12-14: a species' authority from the species index (for checklist CSVs). */
function authorityOfKey(key: any): string {
  const row = state.rowByKey.get(String(key));
  return row ? String(row.authorship || "") : "";
}

/** 2026-12-14: a synonym, linked to its BHL page: historical literature often uses the old name. */
function synonymHtml(name: string): string {
  const url = bhlNameUrl(name);
  return url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(name)} in the Biodiversity Heritage Library"><em>${escapeHtml(name)}</em></a>` : `<em>${escapeHtml(name)}</em>`;
}

/** 2026-12-15: iNaturalist (and Wikipedia) links for the species cards on the page: one lookup per name, kept for
 * the visit; no exact match or no answer gives iNaturalist's search for the name (inatlink.ts). */
const inatCache = new Map<string, Promise<any>>();
function fillInatSlots(): void {
  document.querySelectorAll(".inat-slot:not([data-done])").forEach((slot: any) => {
    if (embedMode && slot.closest(".inspector") && !document.body.classList.contains("embed-details")) return; // 2026-12-24: when the panel opens
    slot.setAttribute("data-done", "1");
    const name = String(slot.getAttribute("data-inat-name") || "");
    const id = String(slot.getAttribute("data-inat-id") || "");
    const key = id ? `id:${id}` : `name:${name.toLowerCase()}`;
    if (!inatCache.has(key)) {
      const url = id ? inatTaxonUrl(id) : inatQueryUrl(name);
      inatCache.set(key, fetchJsonWithTimeout(url, 8000).then((doc: any) => pickInatTaxon(doc, name, id || null)).catch(() => null));
    }
    void (inatCache.get(key) as Promise<any>).then((t: any) => {
      slot.innerHTML = inatLinks(t, name).map((l) => `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(l.title)}">${escapeHtml(l.label)} ↗</a>`).join("");
    });
  });
}

/** 2026-12-15: the main common name (maps built with ranked names), then the others; older maps: the list as before. */
let namesRanked = false;
function commonNamesHtml(row: any): string {
  const c = commonNames(row, namesRanked);
  if (c.main) return `<div class="species-common">${escapeHtml(c.main)}</div>${c.others.length
    ? `<div class="muted-note">Also called: ${escapeHtml(c.others.slice(0, 6).join(", "))}</div>` : ""}`;
  return c.others.length ? `<div class="muted-note">Common names: ${escapeHtml(c.others.slice(0, 4).join(", "))}</div>` : "";
}

/** 2026-12-26: "Aquarium numbers: L046, L098", with where that was read (fishcodes.ts). */
function codesHtml(row: any): string {
  const { codes, sources } = codesOf([String(row.name), ...(state.synonyms.get(row.key) || []).map(String)]);
  return codes.length ? `<div class="muted-note">Aquarium number${codes.length > 1 ? "s" : ""}: ${escapeHtml(codes.join(", "))} (from ${sources.map((s) => `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.name)}</a>`).join(", ")})</div>` : "";
}

function speciesTitle(row: any): string {
  const main = commonNames(row, namesRanked).main;
  return main ? `${row.name} · ${main}` : String(row.name);
}

const citesFor = (row: any) => citesOf(String(row.name), String(row.family || ""), (state.synonyms.get(row.key) || []).map(String));

function speciesInfoHtml(row: any, withPageButton = true): string {
  const everySyn = bestSynonyms(state.synonyms.get(row.key) || [], String(row.name));
  const syn = everySyn.slice(0, 6);
  const pageBtn = `<button type="button" class="btn btn-small btn-primary species-page-btn" data-sp-page="${escapeHtml(String(row.key))}">Species page</button>`;
  // 2026-12-15: the iNaturalist link (and Wikipedia) is filled in after an iNaturalist lookup (fillInatSlots)
  const links = speciesLinks(row, state.keyType, state.speciesGroup).filter((l: any) => l.label !== "iNaturalist");
  const inatSlot = /^[A-Z][a-z-]+ [a-z-]+/.test(String(row.name || ""))
    ? `<span class="inat-slot" data-inat-name="${escapeHtml(String(row.name))}" data-inat-id="${escapeHtml(String(row.inat_taxon_id || ""))}"></span>` : "";
  if (inatSlot) setTimeout(fillInatSlots, 0);
  setTimeout(() => watchPeople(document.body), 0);
  const flags = [row.provisional ? "provisionally accepted" : "", row.extinct ? "extinct" : ""].filter(Boolean);
  return `<div class="species-info">
      <div><em class="species-info-name">${escapeHtml(row.name)}</em> <span class="muted">${authorHtml(String(row.authorship || ""), escapeHtml, { key: String(row.key), name: String(row.name) })}</span></div>
      <div class="muted-note">${row.iucn ? `<span class="iucn-badge iucn-${escapeHtml(row.iucn)}">${escapeHtml(row.iucn)}</span>` : ""} ${citesBadgeHtml(citesFor(row), escapeHtml)}${envChips(row.environment)}${flags.length ? ` · ${escapeHtml(flags.join(", "))}` : ""}</div>
      ${taxonomyBlockHtml(row)}
      ${originalDescriptionHtml(row.key)}
      ${row.iucn === "DD" ? `<div class="muted-note">Data Deficient (DD) is the Red List's own category: its assessors had too little information to judge the risk. It does not mean the species is safe.</div>` : ""}
      ${citesLineHtml(citesFor(row), escapeHtml)}
      ${sensitiveInfo(state.sensitive, row.key) ? `<div class="muted-note sens-line" title="${escapeHtml(SENSITIVE_ABOUT)}">${sensitiveBadgeHtml(sensitiveInfo(state.sensitive, row.key), escapeHtml)} ${escapeHtml(sensitiveText(sensitiveInfo(state.sensitive, row.key)).replace(/^Sensitive: /, ""))}. ${escapeHtml(NEAREST_ABOUT)}</div>` : ""}
      ${commonNamesHtml(row)}
      ${splitNameNote(String(row.name)) ? `<div class="muted-note">${escapeHtml(splitNameNote(String(row.name)))}</div>` : ""}
      ${codesHtml(row)}
      ${syn.length ? `<div class="muted-note">Also known as: ${syn.map((n: string) => synonymHtml(n)).join(", ")}${everySyn.length > syn.length ? ` and ${everySyn.length - syn.length} more` : ""}${syn.some((n: string) => bhlNameUrl(n)) ? ` <span class="syn-note">(each links to old literature in the Biodiversity Heritage Library)</span>` : ""}</div>` : ""}
      ${state.griis && griisSummary(state.griis, row.key, ccName) ? `<div class="muted-note griis-line" title="${escapeHtml(GRIIS_ABOUT)}">${escapeHtml(griisSummary(state.griis, row.key, ccName))} <span class="muted">Country-level only.</span></div>` : ""}
      ${links.length || inatSlot ? `<div class="species-links">${links.map((l: any) => `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.label)} ↗</a>`).join("")}${inatSlot}</div>` : ""}
      <div class="muted-note species-source">${escapeHtml(taxonomySource())}</div>
      ${withPageButton ? `<div class="btn-row">${pageBtn}</div>` : ""}
    </div>`;
}

// --- 2026-12-13: the species' taxonomy block (panel and printed report) ------------------------------------

let indexTaxo: { root: any; lineage: any } = { root: null, lineage: null };
let familyOrders: Record<string, string> = {}; // 2026-12-31: family-orders.json: a map of one family or genus does not say its order

interface TaxoRow { rank: string; name: string; note: string; kind?: string; italic?: boolean }

/** 2026-12-15: species of a group with records on this map (a name with none, kept for its synonyms or the
 * checklist, is not counted), so the taxon card and the species page's taxonomy block give the same number. */
function speciesWithRecords(rows: any[]): number {
  if (rows.some((r: any) => r && !isHybrid(r))) rows = rows.filter((r: any) => r && !isHybrid(r)); // crosses are no species
  const counted = rows.filter((r: any) => r && r.occurrence_count !== undefined);
  return counted.length ? counted.filter((r: any) => Number(r.occurrence_count || 0) > 0).length : rows.length;
}

/** Class, order (from the map's own top taxon, or ``lineage`` in builds that carry it), family and genus with the
 * number of this map's species in each, then the species with its authority. */
function taxonomyRows(row: any): TaxoRow[] {
  const family = String(row.family || "");
  const genus = String(row.genus || String(row.name || "").split(" ")[0] || "");
  const lin = indexTaxo.lineage && family ? indexTaxo.lineage[family] || null : null;
  const root = indexTaxo.root || null;
  const out: TaxoRow[] = [];
  const cls = lin && lin.class ? String(lin.class) : root && String(root.rank).toUpperCase() === "CLASS" ? String(root.name) : "";
  const ord = lin && lin.order ? String(lin.order) : root && String(root.rank).toUpperCase() === "ORDER" ? String(root.name) : familyOrders[family] || "";
  if (cls) out.push({ rank: "Class", name: cls, note: "" });
  if (ord) out.push({ rank: "Order", name: ord, note: "" });
  const nIn = (field: "family" | "genus", v: string) => state.speciesRows.filter((r: any) => Number(r.occurrence_count || 0) > 0
    && (field === "family" ? r.family === v : String(r.genus || String(r.name || "").split(" ")[0]) === v)).length;
  if (family) { const n = nIn("family", family); out.push({ rank: "Family", name: family, note: `${n} species with records on this map`, kind: "family" }); }
  if (genus) { const n = nIn("genus", genus); out.push({ rank: "Genus", name: genus, note: `${n} species with records on this map`, kind: "genus", italic: true }); }
  out.push({ rank: "Species", name: String(row.name || ""), note: String(row.authorship || ""), italic: true });
  return out;
}

function taxonomySource(): string {
  if (state.keyType !== "col") return "Names: GBIF Backbone Taxonomy";
  const tax: any = (state.manifest as any)?.provenance?.taxonomy || {};
  const src = typeof tax.source === "string" && tax.source ? tax.source : "Catalogue of Life XR";
  return `Names: ${src}${tax.source_doi ? `, doi:${tax.source_doi}` : ""} (CC BY 4.0)`;
}

/** Compact ranked lineage in the species panel; family and genus open that taxon on the map. */
function taxonomyBlockHtml(row: any): string {
  const rows = taxonomyRows(row);
  if (rows.length < 2) return "";
  const has = (kind: string, label: string) => state.taxonEntries.some((e) => e.kind === kind && e.label === label);
  const name = (r: TaxoRow) => {
    const text = r.italic ? `<em>${escapeHtml(r.name)}</em>` : escapeHtml(r.name);
    return r.kind && has(r.kind, r.name) ? `<button type="button" class="link-btn" data-taxo="${escapeHtml(r.kind)}|${escapeHtml(r.name)}" title="Show all of ${escapeHtml(r.name)} on the map">${text}</button>` : text;
  };
  const genus = rows.find((r) => r.rank === "Genus");
  const gN = genus ? Number(genus.note.split(" ")[0]) || 0 : 0;
  return `<dl class="taxo-block" aria-label="Taxonomy (Catalogue of Life)">${rows.map((r) => `<dt>${escapeHtml(r.rank)}</dt><dd>${name(r)}${r.note ? ` <span class="muted">${escapeHtml(r.note)}</span>` : ""}</dd>`).join("")}</dl>
    ${genus && gN > 1 && has("genus", genus.name) ? `<div class="muted-note"><button type="button" class="link-btn" data-taxo="genus|${escapeHtml(genus.name)}">All <em>${escapeHtml(genus.name)}</em> species on the map (${gN})</button></div>` : ""}
    ${genus && !embedMode ? `<div class="muted-note"><a href="${escapeHtml(genusUrl(genus.name))}">The genus <em>${escapeHtml(genus.name)}</em>: every species, and old names</a></div>` : ""}`;
}

/** 2026-12-13: "Whole map › Fundulidae › Fundulus" above the taxon card; each step widens the selection. Only for
 * species, genera and families of this map (from its species list); "" for other selections. */
function taxonLineageHtml(rows: SpeciesRow[]): string {
  const sel: any = state.selection;
  if (!sel || !["species", "genus", "family"].includes(String(sel.kind))) return "";
  const first: any = rows[0] || {};
  const family = sel.kind === "family" ? sel.label : String(first.family || "");
  const genus = sel.kind === "genus" ? sel.label : sel.kind === "species" ? String(first.genus || String(first.name || "").split(" ")[0] || "") : "";
  const has = (kind: string, label: string) => Boolean(label) && state.taxonEntries.some((e) => e.kind === kind && e.label === label);
  const step = (kind: string, label: string, italic: boolean) => has(kind, label)
    ? `<button type="button" class="link-btn" data-lineage="${escapeHtml(kind)}|${escapeHtml(label)}" title="Show all of ${escapeHtml(label)}">${italic ? `<em>${escapeHtml(label)}</em>` : escapeHtml(label)}</button>`
    : "";
  const parts = [`<button type="button" class="link-btn" data-lineage="map|" title="Clear the selection: all of this map's records">Whole map</button>`];
  if (sel.kind !== "family" && family) parts.push(step("family", family, false));
  if (sel.kind === "species" && genus) parts.push(step("genus", genus, true));
  const here = sel.kind === "family" ? escapeHtml(sel.label) : `<em>${escapeHtml(sel.label)}</em>`;
  return `<nav class="taxon-lineage" aria-label="Taxonomy">${parts.filter(Boolean).map((x) => `${x}<span class="sep">›</span>`).join("")}<span class="here">${here}</span>${genus && !embedMode ? `<a class="lineage-page" href="${escapeHtml(genusUrl(genus))}" title="All species of ${escapeHtml(genus)} in a list, and what the genus is">Genus page</a>` : ""}</nav>`;
}

// --- 2026-12-13: species from a link that are on other maps -------------------------------------------------

let linkElsewhere: { drawn?: number; total: number; maps: { id: string; title: string; keys: string[] }[]; none: string[] } | null = null;

function linkElsewhereHtml(): string {
  const sel: any = state.selection;
  const e = linkElsewhere;
  if (!e || !sel || !sel.fromSpeciesLink || (!e.maps.length && !e.none.length)) return "";
  const n = e.maps.reduce((t, m) => t + m.keys.length, 0);
  return `<div class="link-elsewhere">
    ${n ? `<p><strong>${n} of the ${e.total} linked species ${n === 1 ? "is" : "are"} on other maps${e.drawn ? `, ${e.drawn < n ? `${e.drawn} of them ` : ""}drawn here as rings` : ""}:</strong></p>
      <ul>${e.maps.map((m) => `<li><a href="${escapeHtml(speciesListLink(window.location.pathname, m.id, m.keys))}">${escapeHtml(shortTitle(m.title))}</a> <span class="muted">(${m.keys.length} species)</span></li>`).join("")}</ul>` : ""}
    ${e.none.length ? `<p class="muted-note">${e.none.length} linked species ${e.none.length === 1 ? "has" : "have"} no records on any map yet.</p>` : ""}
  </div>`;
}

// --- 2026-12-13: the taxon card's "In view only" switch -------------------------------------------------------

const keyView: { on: boolean; counts: Map<string, number> | null; timer: any } = { on: false, counts: null, timer: null };

function keyViewAvailable(): boolean {
  const sb: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  if (!sb) return false;
  const e = networkEntry(String(sb.level).padStart(2, "0"));
  return Boolean(e && e.path);
}

/** Records per selected species in the basins whose centre is on screen (species_basins + network points). */
async function refreshKeyInView(): Promise<void> {
  const map = state.mapInstance;
  const sb: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  if (!map || !sb || !state.selection) return;
  const level = String(sb.level).padStart(2, "0");
  try {
    const [doc, net] = await Promise.all([ensureSpeciesBasins(), loadNetwork(level, "")]);
    if (!doc || !net || !keyView.on) return;
    const bb = map.getBounds();
    const pts = function* () { for (const b of net.byId.values()) yield [b.id, Number(b.lon), Number(b.lat)] as [string, number, number]; };
    const ids = basinsInBounds(pts(), { west: bb.getWest(), south: bb.getSouth(), east: bb.getEast(), north: bb.getNorth() });
    for (const id of basinsOfDots(map)) ids.add(id);
    const want: any = {};
    for (const k of state.keyEntries) if (doc.species && doc.species[String(k.key)]) want[String(k.key)] = doc.species[String(k.key)];
    keyView.counts = new Map(speciesInBasins(want, ids).map((x) => [String(x.key), x.records]));
  } catch (_err) {
    keyView.counts = null;
  }
  renderSpeciesKey();
}

// 2026-12-19: the dot key on the map lists the selection's species (or genera) with records on screen, and their
// records there, by default. Counted from species_basins (records per species per basin) and the basins whose centre
// is in view, as "In view only" does; whole-map totals while the files load or where a map has none.
const mapView: { counts: Map<string, number> | null; sig: string; timer: any; again: number; againSig: string } = { counts: null, sig: "", timer: null, again: 0, againSig: "" };

function mapViewSig(): string {
  const map = state.mapInstance;
  const sel = state.selection ? `${state.selection.kind}:${state.selection.label}:${state.keyEntries.length}` : "";
  if (!map || !sel) return "";
  const b = map.getBounds();
  return `${sel}|${[b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map((x: number) => x.toFixed(3)).join(",")}`;
}

/** 2026-12-25: the basins of the records drawn on screen. Zoomed in, a basin's centre can be off screen, and the key then
 * said "No records of these on screen" beside their dots. */
function basinsOfDots(map: any): Set<string> {
  const layers = state.mapLayerIds.occurrences.filter((id: string) => map.getLayer(id));
  const out = new Set<string>();
  for (const f of layers.length ? map.queryRenderedFeatures({ layers }) : []) if (f.properties && f.properties.hybas_id) out.add(String(f.properties.hybas_id));
  return out;
}

async function refreshMapKeyView(): Promise<void> {
  const map = state.mapInstance;
  const sb: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  const sig = mapViewSig();
  if (!map || !sb || !sig || !state.keyEntries.length) { mapView.counts = null; mapView.sig = sig; return; }
  if (sig === mapView.sig) return;
  mapView.sig = sig;
  try {
    const level = String(sb.level).padStart(2, "0");
    const [doc, net] = await Promise.all([ensureSpeciesBasins(), loadNetwork(level, "")]);
    if (!doc || !net || mapView.sig !== sig) return;
    const bb = map.getBounds();
    const pts = function* () { for (const b of net.byId.values()) yield [b.id, Number(b.lon), Number(b.lat)] as [string, number, number]; };
    const ids = basinsInBounds(pts(), { west: bb.getWest(), south: bb.getSouth(), east: bb.getEast(), north: bb.getNorth() });
    for (const id of basinsOfDots(map)) ids.add(id);
    const want: any = {};
    for (const k of state.keyEntries) if (doc.species && doc.species[String(k.key)]) want[String(k.key)] = doc.species[String(k.key)];
    mapView.counts = new Map(speciesInBasins(want, ids).map((x) => [String(x.key), x.records]));
    // 2026-12-25: nothing, but the dots may still be loading (a flight's last tiles): look again, a few times at most
    if (![...mapView.counts.values()].some((n) => n > 0)) {
      mapView.again = mapView.againSig === sig ? mapView.again + 1 : 1;
      mapView.againSig = sig;
      if (mapView.again <= 4) setTimeout(() => { if (mapView.sig === sig) { mapView.sig = ""; scheduleMapKeyView(); } }, 900);
    }
  } catch (_err) {
    mapView.counts = null;
  }
  if (state.selection && !placeCounts() && keyFollowsView(selectedRows()) && rebuildKey()) return; // it drew the key too
  renderMapKey();
}

function scheduleMapKeyView(): void {
  if (!state.selection || !keyViewAvailable()) return;
  clearTimeout(mapView.timer);
  mapView.timer = setTimeout(() => void refreshMapKeyView(), 400);
}

/** The dot key's counts: the place's (records in one place only), else what is on screen, else null (whole map). */
function mapKeyCounts(): { counts: Map<string, number>; why: string } | null {
  const pc = placeCounts();
  if (pc) return { counts: pc, why: `Records in ${placeFilterPlaces()}.` };
  if (mapView.counts && mapView.sig && mapView.sig === mapViewSig()) return { counts: mapView.counts, why: "Records in the basins on screen." };
  if (mapView.sig !== mapViewSig()) scheduleMapKeyView();
  return null;
}

/** While "In view only" is on, recount after the map stops moving. */
function scheduleKeyInView(): void {
  if (!keyView.on || !state.selection) return;
  clearTimeout(keyView.timer);
  keyView.timer = setTimeout(() => void refreshKeyInView(), 500);
}

// --- 2026-12-13: the live key of what the record dots mean, on the map ----------------------------------------

let mapKeyFolded = false;
let mapKeyAutoFolded = false; // 2026-12-14: folded while an embed's details panel is open (setupEmbed)
try { mapKeyFolded = localStorage.getItem("bm.mapKeyFolded") === "1"; } catch (_err) { mapKeyFolded = false; }
// 2026-12-15: on a small phone the dot key starts folded to its title (a tap opens it), unless the visitor has chosen
try { if (typeof window !== "undefined" && window.innerWidth < 560 && localStorage.getItem("bm.mapKeyFolded") === null) mapKeyFolded = true; } catch (_err) { /* private mode */ }

interface MapKeyItem { colour: string; label: string; common?: string; italic?: boolean; count?: number; letter?: string; ring?: boolean; action?: string; off?: boolean; active?: boolean; page?: string; genus?: string }

/** A link to a species page, opened in place (2026-12-18: in an embed too, inside the frame). */
function speciesPageLinkHtml(key: any, text: string, cls: string): string {
  if (!state.rowByKey.has(String(key))) return "";
  return `<button type="button" class="link-btn ${cls}" data-sp-page="${escapeHtml(String(key))}" title="Open the species page">${text}</button>`;
}

/** 2026-12-19: with "records in <place> only", the key counts that place's records (from the places file's species
 * counts) instead of the whole map's; null otherwise. A host's Panama map listed worldwide genus totals. */
let placeCountCache: { sig: string; counts: Map<string, number> } | null = null;
function placeCounts(): Map<string, number> | null {
  const pf = state.placeFilter;
  if (!pf || pf.mode !== "only" || !pf.codes.length || !placesDoc()) return null;
  const sig = pf.codes.join(",");
  if (placeCountCache && placeCountCache.sig === sig) return placeCountCache.counts;
  const counts = new Map<string, number>();
  for (const code of pf.codes) {
    const c = placeEntry(code);
    for (const sp of (c && c.species) || []) counts.set(String(sp.key), (counts.get(String(sp.key)) || 0) + (Number(sp.count) || 0));
  }
  placeCountCache = { sig, counts };
  return counts;
}

/** What the dots mean now: the chosen taxon's species (letters), or families/genera, or one colour; then approved
 * observations and other maps' rings. Same reading as the key drawn under exported maps. */
function mapKeyModel(): { title: string; items: MapKeyItem[]; note: string; empty: string } {
  const items: MapKeyItem[] = [];
  let title = "Dots";
  let note = "";
  let empty = ""; // 2026-12-20: why no dots of the chosen taxon show
  // 2026-12-25: a story shows places of its own instead of the map's dots
  if (storyDotsAway && !storyOwnDots) return { title, items, note, empty };
  if (storyOwnDots) return { title: "Dots: the story's records, by place", items: [{ colour: storyOwnDots, label: "bigger: more records" }], note: "", empty: "" };
  const n = (v: any) => Number(v) || 0;
  if (filteredTooFarOut()) return { title, items, note, empty }; // none are drawn yet: the chips offer to zoom in
  if (state.showOccurrences && state.selection && state.keyEntries.some((k) => k.genus)) {
    title = `Dots: ${state.selection.label}, by genus`;
    const kc = mapKeyCounts(); // 2026-12-19: the place's records, or those on screen
    const pc = kc ? kc.counts : null;
    const inPlace = (keys: any[]) => keys.reduce((t: number, k: any) => t + (pc!.get(String(k)) || 0), 0);
    const gens = keyGenera(state.keyEntries).map((g) => pc ? { ...g, count: inPlace(g.keys) } : g).filter((g) => !pc || g.count > 0)
      .sort((a, b) => (pc ? b.count - a.count : 0));
    const named = gens.filter((g) => g.color !== OTHER_SPECIES_COLOR);
    const rest = gens.filter((g) => g.color === OTHER_SPECIES_COLOR);
    for (const g of named) items.push({ colour: g.color, label: g.genus, italic: true, count: g.count, action: `gen:${g.genus}`, off: g.keys.every((k) => state.hiddenSpecies.has(k)),
      genus: embedMode && hostOpensReports ? g.genus : undefined }); // 2026-12-19: ↗ to the host's genus page
    if (rest.length) items.push({ colour: OTHER_SPECIES_COLOR, label: `${rest.length} other genera`, count: rest.reduce((t, g) => t + g.count, 0) });
    note = `${kc ? `${kc.why} ` : ""}Click a genus to hide or show it.`;
    empty = keyEmptyReason(pc, state.keyEntries.map((k) => k.key));
  } else if (state.showOccurrences && state.selection && state.keyEntries.length) {
    title = `Dots: ${state.selection.label}${askedColouring() === "species" && severalGenera(selectedRows()) ? ", by species" : ""}`;
    const lettered = state.keyEntries.filter((k) => k.letter);
    const others = state.keyEntries.filter((k) => !k.letter && !k.hybrid);
    const crosses = state.keyEntries.filter((k) => k.hybrid);
    // 2026-12-14: one species: nothing to hide it among, so no toggle; every species links to its page
    const one = state.keyEntries.length === 1;
    const kc = mapKeyCounts(); // 2026-12-19: the place's records, or those on screen
    const pc = kc ? kc.counts : null;
    const cnt = (k: any) => pc ? (pc.get(String(k.key)) || 0) : n(k.count);
    const shown = (k: any) => !pc || one || cnt(k) > 0 || state.hiddenSpecies.has(k.key);
    const byCount = (a: any, b: any) => (pc ? cnt(b) - cnt(a) : 0);
    for (const k of lettered.filter(shown).sort(byCount)) items.push({ colour: k.color, label: k.name, italic: true, count: cnt(k), letter: k.letter,
      action: one ? undefined : `sp:${k.key}`, off: !one && state.hiddenSpecies.has(k.key), page: String(k.key) });
    const othersShown = others.filter(shown);
    if (othersShown.length) items.push({ colour: othersShown[0].color, label: `${othersShown.length} other species`, count: othersShown.reduce((t, k) => t + cnt(k), 0) });
    const crossed = crosses.filter(shown);
    if (crossed.length) items.push({ colour: crossed[0].color, label: crossed.length === 1 ? "1 hybrid" : `${crossed.length} hybrids`, count: crossed.reduce((t, k) => t + cnt(k), 0) });
    note = `${kc ? `${kc.why} ` : ""}${one ? "" : "Click a species to hide or show it; ↗ opens its page."}`.trim();
    empty = keyEmptyReason(pc, state.keyEntries.map((k) => k.key));
  } else if (state.showOccurrences && dotsGrouping() && !state.keyEntries.length) {
    title = `Dots: by ${dotNoun(dots.mode, false)}${dots.counts && dots.counts.size ? " (records in view)" : ""}`;
    if (dots.sorting && !dots.counts) return { title, items, note: "Sorting the records in view…", empty };
    const colouring = dots.mode === "family" ? colourGroups(dots.groups, "family", null) : dots.view;
    const colourOf = new Map<string, string>();
    for (const g of colouring) colourOf.set(g.label, g.colour);
    const counted = Boolean(dots.counts && dots.counts.size);
    const rows = counted ? colourGroups(dots.groups, dots.mode, dots.counts).map((g: any) => ({ ...g, colour: colourOf.get(g.label) || OTHER_GROUP_COLOUR }))
      : colouring.filter((g: any) => g.total > 0);
    const top = rows.filter((g: any) => g.colour !== OTHER_GROUP_COLOUR && (counted ? g.inView > 0 : true));
    const rest = rows.filter((g: any) => g.colour === OTHER_GROUP_COLOUR && (counted ? g.inView > 0 : g.total > 0));
    const kept = (g: any) => (dots.mode === "family" && livebearersHidden() ? keptRelatives(g.label) : undefined);
    for (const g of top) items.push({ colour: g.colour, label: g.label, common: kept(g), italic: dots.mode !== "family", count: counted ? n(g.inView) : n(g.total), action: `grp:${g.label}`, page: dots.mode === "species" && g.keys.length && !embedMode ? String(g.keys[0]) : undefined, active: dots.only === g.label, off: Boolean(dots.only) && dots.only !== g.label });
    if (rest.length) items.push({ colour: OTHER_GROUP_COLOUR, label: `${rest.length} other ${dotNoun(dots.mode, rest.length !== 1)}`,
      count: rest.reduce((t: number, g: any) => t + (counted ? n(g.inView) : n(g.total)), 0) });
    note = (dots.only ? "Showing one group: click it again for all." : "Click one to show only it.") + (livebearersHidden() ? " Livebearers are hidden." : "");
  } else if (state.showOccurrences) {
    items.push({ colour: OCCURRENCE_COLOR, label: "GBIF records" });
  }
  if (state.showApproved && Array.isArray(state.approvedOccurrences) && state.approvedOccurrences.length) {
    items.push({ colour: "#d97706", label: "Approved observations (not yet on GBIF)" });
  }
  for (const id of state.overlaySel) {
    const ov = state.overlays.get(id);
    if (ov) items.push({ colour: ov.colour, label: overlayLabel(ov, shortTitle(ov.title)), ring: true });
  }
  return { title, items, note, empty };
}

/** 2026-12-20: "none" (no mapped records at all), "place" (none in the place shown), "screen" (none on screen), or "". */
function keyEmptyReason(counts: Map<string, number> | null, keys: any[]): string {
  const rows = selectedRows();
  if (rows.length && rows.every((r) => !(Number(r.occurrence_count) > 0))) return "none";
  if (!counts) return "";
  if (keys.some((k) => (counts.get(String(k)) || 0) > 0)) return "";
  return state.placeFilter && state.placeFilter.mode === "only" ? "place" : "screen";
}

let storyDotsAway = false; // 2026-12-25: a story step shows the basins alone: the key does not list dots that are not there
let storyOwnDots = ""; // their colour; 2026-12-25: a story's own places are on the map (STORY_SHAPES, points)
const STORY_SHAPE_DOT = "#c2410c";
let storyPictureNote = ""; // 2026-12-24: a story shows a satellite picture of a place known from a survey, not from GBIF

function keyEmptyHtml(reason: string): string {
  // 2026-12-25: a story that shows a place from space means the place: a plain 0 is enough there
  if (!reason || (reason === "screen" && storyGround && !storyPictureNote)) return "";
  const text = reason === "none" ? "No mapped records."
    : reason === "place" ? `No records of these in ${placeFilterPlaces()}.`
    : storyPictureNote ? storyPictureNote
    : "No records of these on screen.";
  const acts = reason === "none" ? "" : reason === "place"
    ? `<button type="button" class="link-btn" data-mk="clearplace">Clear the place</button>`
    : `<button type="button" class="link-btn" data-mk="fitrec">Back to the records</button>`;
  // one species: the reason is known (coverage.ts); it comes a moment later
  const one = reason === "none" && selectedRows().length === 1 ? String(selectedRows()[0].key) : "";
  if (one) void unmapped(one).then((u) => { const el = document.querySelector(`.mk-empty[data-none="${CSS.escape(one)}"]`); if (el && u) el.textContent = `${reasonOf(u, { withheld: Boolean(sensitiveInfo(state.sensitive, one)) }).title}: no mapped records.`; });
  return `<div class="mk-empty"${one ? ` data-none="${escapeHtml(one)}"` : ""}>${escapeHtml(text)} ${acts}</div>`;
}

/** 2026-12-24: what the springs' colours mean, while they are on the map. */
function springsKeyHtml(): string {
  if (!springsPath() || !(getEl("toggle-springs") as any)?.checked) return "";
  return `<div class="mk-springs"><span><b aria-hidden="true">◆</b> Springs, by water temperature</span><i aria-hidden="true"></i><small><span>6 °C</span><span>17</span><span>21</span><span>25</span><span>40</span><span>70 °C</span></small><small>Gray: no temperature given</small></div>`;
}

// 2027-01-01, owner: "does it make sense to also note # of gbif records per species, not just the ones mapped?" Asked live, for the species chosen.
const gbifTotals = new Map<string, number | null>(); // null: on its way, or no answer
function gbifTotal(key: string): number | null {
  if (!gbifTotals.has(key)) {
    gbifTotals.set(key, null);
    void areaLookups.ask([...taxonParams(key, state.keyType), ["occurrenceStatus", "PRESENT"], ["limit", "0"]]).then((d: any) => {
      gbifTotals.set(key, Number(d?.count) || 0);
      renderMapKey();
      fillGbifTile(key);
    }).catch(() => { /* the line stays away */ });
  }
  return gbifTotals.get(key) ?? null;
}
function gbifTotalsHtml(): string {
  const rows = state.selection && !embedMode ? selectedRows() : [];
  if (!rows.length || rows.length > 4 || !["species", "compare", "multi"].includes(String(state.selection!.kind))) return "";
  const lines = rows.map((row) => { const n = Number(row.occurrence_count) || 0, all = gbifTotal(String(row.key)); return all !== null && all >= n && all ? `<div>${rows.length > 1 ? `<em>${escapeHtml(row.name)}</em>: ` : ""}${escapeHtml(n.toLocaleString("en-US"))} mapped of ${escapeHtml(all.toLocaleString("en-US"))} on GBIF</div>` : ""; }).join("");
  return lines ? `<div class="mk-note mk-gbif">${lines}</div>` : "";
}
/** The tile on the species page. */
function fillGbifTile(key: string): void {
  const el = getEl("sr-gbif-total"), all = gbifTotals.get(key);
  if (el && el.dataset.key === key && all) { el.textContent = all.toLocaleString("en-US"); el.closest(".metric-tile")?.classList.remove("hidden"); }
}

function renderMapKey(): void {
  refreshHostOverlayColours?.();
  pointsLayer?.refresh();
  const box = getEl("hud-dotkey");
  if (!box) return;
  // 2026-12-24: until the address's species or place is applied, the key would list the whole map's families
  if (!state.viewReady && opensSomewhere(state.initialView || ({} as any)) && !state.selection && !state.placeFilter) { box.classList.add("hidden"); return; }
  const m = mapKeyModel();
  const pts = gbifTotalsHtml() + areasKeyHtml() + pointsKeyHtml() + springsKeyHtml(); const lake = lakeKeyHtml(); // 2026-12-19
  const sorting = Boolean(dots.sorting) && m.title !== "Dots";
  if (!m.items.length && !pts && !sorting && !lake) { box.classList.add("hidden"); return; }
  box.classList.remove("hidden");
  if (!m.items.length && !sorting) { box.innerHTML = lake + pts; return; }
  const multi = m.items.length > 1 || m.title !== "Dots";
  if (!multi) {
    const it = m.items[0];
    box.innerHTML = `${lake}<span class="legend-swatch" style="background:${escapeHtml(it.colour)};border-radius:50%"></span>${escapeHtml(it.label)}${dotSwitchHtml()}${pts}`;
    return;
  }
  const kinds = embedMode ? new Map<string, string>() : genusKinds(m.items.filter((it) => it.italic).map((it) => it.label), state.speciesRows);
  const item = (it: MapKeyItem) => {
    const dot = `<span class="mk-dot${it.ring ? " ring" : ""}" style="${it.ring ? `border-color:${escapeHtml(it.colour)}` : `background:${escapeHtml(it.colour)}`}">${it.letter ? escapeHtml(it.letter) : ""}</span>`;
    const common = it.common || (it.italic ? genusCommonName(it.label) || kinds.get(it.label) || "" : ""); // 2026-12-14: Oreochromis (tilapias)
    const name = `<span class="mk-name">${it.italic ? `<em>${escapeHtml(it.label)}</em>` : escapeHtml(it.label)}${common ? ` <span class="mk-common">(${escapeHtml(common)})</span>` : ""}</span>`;
    const count = it.count !== undefined ? `<span class="mk-n">${escapeHtml(it.count.toLocaleString("en-US"))}</span>` : "";
    const page = it.page ? speciesPageLinkHtml(it.page, it.action ? "↗" : "Species page ↗", "mk-page")
      : it.genus ? `<button type="button" class="link-btn mk-page" data-host-genus="${escapeHtml(it.genus)}" title="Open the genus page" aria-label="Open the page for ${escapeHtml(it.genus)}">↗</button>` : "";
    if (it.action) return `<li class="mk-li"><button type="button" class="mk-item${it.off ? " off" : ""}${it.active ? " active" : ""}" data-mk="${escapeHtml(it.action)}" aria-pressed="${it.off ? "false" : "true"}">${dot}${name}${count}</button>${page}</li>`;
    if (it.page) return `<li class="mk-li"><span class="mk-item">${dot}${speciesPageLinkHtml(it.page, it.italic ? `<em>${escapeHtml(it.label)}</em>` : escapeHtml(it.label), "mk-name mk-name-link")}${count}</span></li>`; // 2026-12-15: the name is the link; a second "Species page" line made the key taller than its box
    return `<li><span class="mk-item">${dot}${name}${count}</span></li>`;
  };
  const folded = mapKeyFolded || mapKeyAutoFolded;
  box.innerHTML = `${lake}<div class="mk-head"><span>${escapeHtml(m.title)}</span>
      <button type="button" class="mk-fold" data-mk="fold" aria-expanded="${!folded}" title="${folded ? "Show the key" : "Fold the key away"}">${folded ? "+" : "–"}</button></div>
    ${folded ? "" : `${dotSwitchHtml()}${keyEmptyHtml(m.empty)}<ul>${m.items.map(item).join("")}</ul>${m.note ? `<div class="mk-note">${escapeHtml(m.note)}</div>` : ""}${pts}`}`;
}

function bindFadeSwitch(): void {
  getEl("hud-legend")?.addEventListener("change", (e: any) => {
    if (!e.target || !e.target.matches || !e.target.matches("[data-fade-others]")) return;
    fadeOthers = Boolean(e.target.checked);
    syncMapFiltersAndLayers();
    (document.querySelector("#hud-legend [data-fade-others]") as any)?.focus(); // the legend was drawn again
  });
}

function bindMapKey(): void {
  // 2026-12-20: legend entries pick out their basins (click again, or Show all, for every basin)
  const legend = getEl("hud-legend");
  const onFocus = (e: any) => {
    if (e.target && e.target.closest && e.target.closest("a")) return; // the feow.org link
    const b = e.target && e.target.closest ? e.target.closest("[data-lfocus]") : null;
    if (!b) return;
    if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    const v = String(b.getAttribute("data-lfocus"));
    setLegendFocus(v === "all" ? null : Number(v));
  };
  legend?.addEventListener("click", onFocus);
  legend?.addEventListener("keydown", onFocus);
  getEl("hud-dotkey")?.addEventListener("change", (e: any) => { // 2026-12-19: the points file's switch
    const c = e.target && e.target.closest ? e.target.closest("[data-mk-pts]") : null;
    if (!c || !pointsFile) return;
    pointsFile.visible = Boolean(c.checked);
    pointsLayer?.setVisible(pointsFile.visible);
  });
  getEl("hud-dotkey")?.addEventListener("click", (e: any) => {
    if (e.target?.closest?.("[data-np-hide]")) { clearAreas(); return; } // 2027-01-01
    const b = e.target && e.target.closest ? e.target.closest("[data-mk]") : null;
    if (!b) return;
    const act = String(b.getAttribute("data-mk"));
    if (act === "fitrec") { fitRecords(); return; } // 2026-12-20
    if (act === "droplake") { dropLake(); return; }
    if (act === "clearplace") { clearPlaceFilter(); return; }
    if (act === "fold") {
      if (mapKeyAutoFolded) { keyOpenedBeside = keyFoldedBeside; mapKeyAutoFolded = keyFoldedBeside = false; mapKeyFolded = false; keyUserOpened = true; renderMapKey(); return; } // the visitor wants it back
      mapKeyFolded = !mapKeyFolded;
      try { localStorage.setItem("bm.mapKeyFolded", mapKeyFolded ? "1" : "0"); } catch (_err) { /* private mode */ }
      renderMapKey();
      return;
    }
    if (act.startsWith("sp:")) {
      const entry = state.keyEntries.find((k) => String(k.key) === act.slice(3));
      if (!entry) return;
      if (state.hiddenSpecies.has(entry.key)) state.hiddenSpecies.delete(entry.key);
      else state.hiddenSpecies.add(entry.key);
      renderSpeciesKey();
      syncMapFiltersAndLayers();
      return;
    }
    if (act.startsWith("gen:")) {
      const keys = state.keyEntries.filter((k) => k.genus === act.slice(4)).map((k) => k.key);
      const allOff = keys.every((k) => state.hiddenSpecies.has(k));
      for (const k of keys) { if (allOff) state.hiddenSpecies.delete(k); else state.hiddenSpecies.add(k); }
      renderSpeciesKey();
      syncMapFiltersAndLayers();
      return;
    }
    if (act.startsWith("by:")) {
      setDotMode(act.slice(3));
      (getEl("hud-dotkey")?.querySelector(`[data-mk="${act}"]`) as HTMLElement | null)?.focus(); // the key was drawn again
      return;
    }
    if (act.startsWith("grp:")) {
      const label = act.slice(4);
      dots.only = dots.only === label ? "" : label;
      syncMapFiltersAndLayers();
      dotsFollowZoom();
    }
  });
}

function renderSpeciesKey(): void {
  renderMapKey();
  const card = getEl("species-key-card");
  const body = getEl("species-key");
  if (!state.selection && state.spread.on) setSpread(false);
  if (!state.selection && (state.trace.kind === "risk" || state.trace.kind === "climate")) clearTrace();
  if (!card || !body) return;
  if (!state.selection) {
    card.classList.add("hidden");
    body.innerHTML = "";
    return;
  }
  card.classList.remove("hidden");
  const rows = selectedRows();
  const head = getEl("species-key-title");
  if (head) head.innerHTML = ["species", "genus", "family"].includes(String(state.selection.kind))
    ? `${state.selection.kind === "family" ? escapeHtml(state.selection.label) : `<em>${escapeHtml(state.selection.label)}</em>`} <span class="muted taxon-rank">${escapeHtml(state.selection.kind)}</span>`
    : "Species key";
  const genusMode = state.keyEntries.some((k) => k.genus);
  // 2026-12-13: "In view" counts (basins on screen) replace the map totals and hide species with none in view
  // 2026-12-19: so do the place's own counts while the map shows one place's records only ("records in Panama
  // only" listed all 413 species of the group with their worldwide totals)
  const placeOnly = keyView.on && keyView.counts ? null : placeCounts();
  const inView = keyView.on && keyView.counts ? keyView.counts : placeOnly;
  const countOf = (k: any) => (inView ? inView.get(String(k.key)) || 0 : k.count);
  const visible = (k: any) => !inView || countOf(k) > 0;
  const lettered = state.keyEntries.filter((k) => k.letter && visible(k));
  const others = state.keyEntries.filter((k) => !k.letter && !k.genus && !k.hybrid && visible(k));
  const truncated = state.keyEntries.some((k) => !k.letter && !k.genus && !k.hybrid);
  const crosses = state.keyEntries.filter((k) => k.hybrid && visible(k));
  const pageLink = (k: any) => state.rowByKey.has(String(k.key)) ? `<button type="button" class="link-btn key-page" data-sp-page="${escapeHtml(String(k.key))}" title="Species page for ${escapeHtml(k.name)}" aria-label="Species page for ${escapeHtml(k.name)}">Species page</button>` : ""; // 2026-12-15: "page" alone read as cut off
  const speciesLi = (k: any) => {
    const off = state.hiddenSpecies.has(k.key);
    return `<li class="key-li"><button type="button" class="key-row${off ? " off" : ""}" data-key="${k.key}" aria-pressed="${!off}">
        <span class="key-dot" style="background:${k.color}">${k.letter}</span>
        <em>${escapeHtml(k.name)}</em><span class="muted">${countOf(k).toLocaleString("en-US")}</span></button>${pageLink(k)}</li>`;
  };
  const genusOfKey = (k: any) => String(k.genus || state.rowByKey.get(String(k.key))?.genus || String(k.name).split(" ")[0]);
  let items = "";
  if (genusMode) {
    // a genus row (hide or show all its species) with its species folded beneath
    items = keyGenera(state.keyEntries).map((g) => {
      const sp = state.keyEntries.filter((k) => k.genus === g.genus && visible(k));
      if (!sp.length) return "";
      const n = sp.reduce((t, k) => t + countOf(k), 0);
      const allOff = sp.every((k) => state.hiddenSpecies.has(k.key));
      return `<li class="key-li key-genus-li"><button type="button" class="key-row${allOff ? " off" : ""}" data-genus="${escapeHtml(g.genus)}" aria-pressed="${!allOff}">
          <span class="key-dot" style="background:${g.color}"></span><em>${escapeHtml(g.genus)}</em><span class="muted">${n.toLocaleString("en-US")}</span></button>
        <details class="key-genus-sp"><summary>${sp.length} species</summary><ul class="species-key">${sp.map(speciesLi).join("")}</ul></details></li>`;
    }).join("");
  } else {
    // a family's species under their genus (letters stay in record order)
    const multiGenus = state.selection.kind === "family" && new Set(lettered.map(genusOfKey)).size > 1;
    const order = multiGenus ? [...lettered].sort((a, b) => genusOfKey(a).localeCompare(genusOfKey(b)) || b.count - a.count) : lettered;
    let last = "";
    for (const k of order) {
      if (multiGenus && genusOfKey(k) !== last) { last = genusOfKey(k); items += `<li class="key-genus-head"><em>${escapeHtml(last)}</em></li>`; }
      items += speciesLi(k);
    }
    items += others.length
      ? `<li><div class="key-row key-other"><span class="key-dot" style="background:${others[0].color}"></span>
        <span>${others.length} other species</span><span class="muted">${others.reduce((n, k) => n + countOf(k), 0).toLocaleString("en-US")}</span></div></li>`
      : "";
  }
  const shownSpecies = state.keyEntries.filter((k) => visible(k) && !k.hybrid).length;
  const single = rows.length === 1 ? rows[0] : null;
  body.innerHTML = `
    ${linkElsewhereHtml()}
    ${taxonLineageHtml(rows)}
    ${single ? `<div id="species-hero" aria-live="polite"></div><div id="species-about"></div>${speciesInfoHtml(single)}<div id="species-water" data-key="${escapeHtml(String(single.key))}"></div>` : ""}
    ${single ? `<div id="species-photos" class="photo-block" aria-live="polite"></div>` : ""}
    <p class="muted-note"><strong>${escapeHtml(state.selection.label)}</strong> · ${escapeHtml(state.selection.kind)} ·
      ${single && !Number(single.occurrence_count) ? "no mapped records" : `${speciesWithRecords(rows)} species with records on this map`}${inView ? `, <strong>${shownSpecies}</strong> ${placeOnly ? `in ${escapeHtml(placeFilterPlaces())}` : "in view"}` : ""}${genusMode ? ` · dots colored by genus` : truncated ? keyFollowsView(rows) ? ` (letters for up to ${MAX_KEY_SPECIES} species on screen; the rest in gray)` : ` (letters for the ${state.keyEntries.filter((k) => k.letter).length} most recorded; the rest in gray)` : ""}</p>
    <div id="key-coverage"></div>
    ${keyViewAvailable() && rows.length > 1 ? `<label class="layer-toggle key-inview"><input type="checkbox" id="key-inview"${keyView.on ? " checked" : ""} />
      <span>In view only <small>${keyView.on && !keyView.counts ? "counting…" : "species with records in the basins on screen, with their records there"}</small></span></label>` : ""}
    ${state.mapLayerIds.speciesBins.length ? "" : `<p class="muted-note">This release shows individual records from zoom ${(state.manifest?.layers.occurrence_bins_max_zoom ?? 8) + 1}; zoom in to see them.</p>`}
    <ul class="species-key">${items}</ul>
    ${crosses.length ? `<details class="key-crosses"><summary>Hybrids (${crosses.length}), not counted as species</summary><ul class="species-key">${crosses.map(speciesLi).join("")}</ul></details>` : ""}
    <div class="key-actions">
      <button type="button" class="btn btn-ghost" id="key-show-all">Show all</button>
      ${selectionBounds(rows) || (state.selection as any).bbox ? `<button type="button" class="btn btn-ghost" id="key-fit">Zoom to results</button>` : ""}
      <button type="button" class="btn btn-ghost" id="key-clear">Clear</button>
    </div>
    <div id="spread-box"></div>
    <div id="risk-box"></div>
    ${single ? `<div id="cm-box"></div><div id="co-box"></div><div id="profile-box"></div>` : ""}`;
  if (["genus", "family"].includes(String(state.selection.kind))) void fillCoverage(getEl("key-coverage"), String(state.selection.kind), String(state.selection.label)); // 2026-12-31
  getEl("key-inview")?.addEventListener("change", (e: any) => {
    keyView.on = Boolean(e.target.checked);
    keyView.counts = null;
    if (keyView.on) void refreshKeyInView();
    renderSpeciesKey();
  });
  body.querySelectorAll("[data-genus]").forEach((btn: any) => btn.addEventListener("click", () => {
    const g = String(btn.getAttribute("data-genus"));
    const keys = state.keyEntries.filter((k) => k.genus === g).map((k) => k.key);
    const allOff = keys.every((k) => state.hiddenSpecies.has(k));
    for (const k of keys) { if (allOff) state.hiddenSpecies.delete(k); else state.hiddenSpecies.add(k); }
    renderSpeciesKey();
    syncMapFiltersAndLayers();
  }));
  body.querySelectorAll(".key-row[data-key]").forEach((btn: any) => {
    btn.addEventListener("click", () => {
      const raw = btn.getAttribute("data-key");
      const entry = state.keyEntries.find((k) => String(k.key) === raw);
      if (!entry) return;
      const key = entry.key;
      if (state.hiddenSpecies.has(key)) state.hiddenSpecies.delete(key);
      else state.hiddenSpecies.add(key);
      renderSpeciesKey();
      syncMapFiltersAndLayers();
    });
  });
  getEl("key-show-all")?.addEventListener("click", () => {
    state.hiddenSpecies = new Set<any>();
    renderSpeciesKey();
    syncMapFiltersAndLayers();
  });
  getEl("key-fit")?.addEventListener("click", () => fitToSelection());
  getEl("key-clear")?.addEventListener("click", () => applySelection(null));
  body.querySelectorAll("[data-lineage]").forEach((b: any) => b.addEventListener("click", () => {
    const [kind, label] = String(b.getAttribute("data-lineage")).split("|");
    if (kind === "map") { applySelection(null); return; }
    const entry = state.taxonEntries.find((e) => e.kind === kind && e.label === label);
    if (entry) applySelection(entry);
  }));
  renderSpreadBox();
  renderRiskBox();
  renderClimateBox(single);
  for (const waits of ["screen", "with"] as const) toolNext(waits); // 2026-12-24: the Tools menu waits for a species
  // 2026-12-24: in an embed the card is behind the closed details panel: its photos, profile and neighbours (GBIF,
  // iNaturalist and two data files) load when the panel first opens
  if (single) whenCardSeen(() => {
    if (!getEl("species-photos")) return;
    fillInatSlots();
    void renderCoBox(single);
    void renderProfileBox(single);
    void fillWater(single, "species-water");
    void loadSpeciesPhotos(single, "species-photos", "species-hero");
    void fillWords(single, "species-about");
  });
}

let cardWaiting: (() => void) | null = null;
let cardWatch: any = null;
function whenCardSeen(fill: () => void): void {
  const open = () => document.body.classList.contains("embed-details");
  if (!embedMode || open()) { cardWaiting = null; fill(); return; }
  cardWaiting = fill; // the latest card only
  if (cardWatch) return;
  cardWatch = new MutationObserver(() => {
    if (!open() || !cardWaiting) return;
    const go = cardWaiting;
    cardWaiting = null;
    go();
  });
  cardWatch.observe(document.body, { attributes: true, attributeFilter: ["class"] });
}

// --- Stage 15 part 4: environmental profile -------------------------------------------------

let profileDoc: any = null;

function profileDefs(): any[] {
  // 2026-12-24: not the classes (ecoregion, rock type): a median of their numbers means nothing (speciesClasses)
  return METRICS.filter((m) => m.envKey && !m.classField && (m.kind === "value" || m.kind === "bands")).map((m) => ({ key: m.envKey, label: m.label, unit: m.unit }));
}

let basinClasses: Promise<any> | null = null;

/** 2026-12-24: the freshwater ecoregions and rock types of a species' basins, as shares (profile.ts classRows). */
async function speciesClasses(key: any, used: Set<string> | null = null): Promise<ClassRow[]> {
  const layer: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  if (!layer || Number(layer.level) !== 6) return []; // basin-classes.json is for level 6
  basinClasses ??= fetchJsonWithTimeout("/basin-classes.json", 15000).catch(() => { basinClasses = null; return null; });
  const [doc, classes] = await Promise.all([ensureSpeciesBasins().catch(() => null), basinClasses]);
  const rocks = metricById("env_lithology").bands;
  const rock = (id: number) => { const i = rocks ? rocks.edges.indexOf(id) : -1; return i >= 0 ? rocks!.labels[i] : ""; };
  const rows = doc && doc.species ? doc.species[String(key)] : null;
  return classRows(rows && used ? rows.filter((r: any[]) => used.has(String(r[0]))) : rows, classes, [
    { key: "ecoregion", label: metricById("env_ecoregion").label, at: 0, name: feowName },
    { key: "lithology", label: metricById("env_lithology").label, at: 1, name: rock },
  ]);
}

function profileConv(key: string, raw: any): any {
  return envValue(state.manifest, key, raw);
}

async function ensureProfiles(): Promise<any> {
  const layer: any = state.manifest ? (state.manifest.layers as any).profiles : null;
  if (!layer) return null;
  if (!profileDoc || profileDoc.release_version !== state.manifest?.current_version) {
    profileDoc = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, layer.path), 30000);
  }
  return profileDoc;
}

// 2026-12-26: which basins the profile stands on (profilesets.ts): native ones at first, never the strays unasked

const envRegions = new Map<string, Promise<any>>();
/** The environment of a region's basins (basin-env-<region>.json, under 220 KB on the wire), loaded once. */
function loadBasinEnv(region: string): Promise<any> {
  if (!envRegions.has(region)) envRegions.set(region, fetchJsonWithTimeout(`/basin-env-${region}.json`, 20000).catch(() => { envRegions.delete(region); return null; }));
  return envRegions.get(region)!;
}

interface JudgedSpecies { key: string; release: string; uses: BasinUse[]; env: Map<string, any[]>; columns: string[]; company?: any }
let judged: { key: string; release: string; ready: Promise<JudgedSpecies | null>; doc: JudgedSpecies | null } | null = null;

/** Each basin of a species with its label and whether it passes the checks; null when a file it needs is missing. Kept
 *  for the species asked for last. */
function judgedBasins(row: any): Promise<JudgedSpecies | null> {
  const key = String(row.key), release = String(state.manifest?.current_version || "");
  if (judged && judged.key === key && judged.release === release) return judged.ready;
  const mine: NonNullable<typeof judged> = { key, release, doc: null, ready: Promise.resolve(null) };
  mine.ready = (async () => {
    const doc = await ensureSpeciesBasins();
    if (!doc || Number(doc.level) !== 6) return null; // the environment files are of level 6
    const rows: any[] = doc.species?.[key] || [];
    const regions = [...new Set(rows.map((r) => String(r[0])[0]))].filter((r) => /^[1-9]$/.test(r));
    const [lite, envs, lists] = await Promise.all([loadSpeciesLite(), Promise.all(regions.map(loadBasinEnv)), Promise.all(regions.map((r) => loadNativity(r).catch(() => null)))]);
    if (!lite || !envs.length || envs.some((e) => !e)) return null;
    const env = new Map<string, any[]>(rows.map((r) => [String(r[0]), envs[regions.indexOf(String(r[0])[0])]?.basins[String(r[0])]] as [string, any[]]).filter(([, v]) => v));
    const uses = judgeBasins({ key, name: String(row.name), family: String(row.family || ""), map: state.dataset ? String(state.dataset.id) : "default", bbox: row.bbox }, rows, doc.basin_info || {}, env, lite, Object.fromEntries(regions.map((r, i) => [r, lists[i]])));
    return (mine.doc = { key, release, uses, env, columns: envs[0].columns });
  })().catch(() => null).then((d) => { if (!d && judged === mine) judged = null; return d; });
  judged = mine;
  return mine.ready;
}

interface SpeciesProfile { doc: any; rows: any[]; n: number; months: any; set: ProfileSet; judged: JudgedSpecies | null; used: Set<string> | null }
let profileChoice: ProfileSet | "" = ""; // the reader's choice of basins, for every species; "": the default of each

/** A species' environmental profile. Without `choice` it is the default: native basins, or those that pass the checks where
 *  hardly any native one is on record. `doc` has the form of profiles.json. Null when the map has no profiles. */
async function speciesProfile(row: any, choice: ProfileSet | "" = ""): Promise<SpeciesProfile | null> {
  if (!(state.manifest?.layers as any)?.profiles) return null;
  const j = await judgedBasins(row);
  if (!j || !j.uses.length) { // every published record, as the map's build worked it out
    const doc = await ensureProfiles();
    return { doc, rows: profileRows(doc, row.key, profileDefs(), profileConv), n: basinCount(doc, row.key), months: profileMonths(doc, row.key), set: "all", judged: null, used: null };
  }
  const set = choice || defaultSet(j.uses);
  const used = basinsOfSet(j.uses, set);
  const doc = { species: { [String(row.key)]: profileFrom(used, j.env, j.columns) } };
  return { doc, rows: profileRows(doc, row.key, profileDefs(), profileConv), n: basinCount(doc, row.key), months: profileMonths(doc, row.key), set, judged: j, used: new Set(used.map((b) => b.id)) };
}

const useBasinName = (j: JudgedSpecies, id: string): string => nameOfBasin(basinNames, { hybas_id: id, pfaf_id: j.env.get(id)?.[0] })?.name || `Basin ${id}`;

/** The choice of records, and the basins it leaves out with the reason for each. */
function profileSetsHtml(p: SpeciesProfile, boxId: string): string {
  const j = p.judged;
  if (!j) return `<p class="muted-note">These ranges cover every published record, strays and mistakes included: the files that tell them apart could not be read.</p>`;
  const def = defaultSet(j.uses);
  const left = j.uses.filter((b) => !p.used!.has(b.id)).sort((a, b) => Number(b.standing === "doubtful") - Number(a.standing === "doubtful") || b.records - a.records);
  const shown = left.slice(0, 60);
  return `<fieldset class="prof-sets"><legend>Records used</legend>${PROFILE_SETS.map((s) => { const n = basinsOfSet(j.uses, s.id).length;
    return `<label title="${escapeHtml(s.about)}"><input type="radio" name="${boxId}-set" value="${s.id}"${p.set === s.id ? " checked" : ""}${n ? "" : " disabled"} /> ${escapeHtml(s.name)} <small>${n.toLocaleString("en-US")} basin${n === 1 ? "" : "s"}${s.id === def ? ", default" : ""}</small></label>`; }).join("")}</fieldset>
    <p class="muted-note">${escapeHtml(PROFILE_SETS.find((s) => s.id === p.set)!.about)}${def === "checked" && p.set === "checked" ? " Its native basins on record are too few for a range of their own." : ""}</p>
    ${left.length ? `<details class="prof-left"><summary>${left.length.toLocaleString("en-US")} basin${left.length === 1 ? "" : "s"} left out: ${escapeHtml(leftText(j.uses, p.set))}</summary>
      <ul>${shown.map((b) => `<li><a href="/river.html?basin=${escapeHtml(b.id)}" target="_blank" rel="noopener">${escapeHtml(useBasinName(j, b.id))}</a>${b.country ? `, ${escapeHtml(countryName(b.country, "en"))}` : ""} <span class="muted">(${b.records.toLocaleString("en-US")} record${b.records === 1 ? "" : "s"}${b.first ? `, first in ${b.first}` : ""})</span> <span class="life-badge is-${escapeHtml(b.standing)}">${escapeHtml(b.label)}</span> ${escapeHtml(b.why)}</li>`).join("")}</ul>
      ${left.length > shown.length ? `<p class="muted-note">…and ${(left.length - shown.length).toLocaleString("en-US")} more in the table of basins.</p>` : ""}</details>` : ""}`;
}

async function renderProfileBox(row: any, boxId = "profile-box"): Promise<void> {
  const box = getEl(boxId);
  if (!box || !(state.manifest?.layers as any)?.profiles) return;
  if (!box.querySelector(".profile-box")) box.innerHTML = `<p class="muted-note">Loading the environmental profile…</p>`;
  const asked = profileChoice;
  let p: SpeciesProfile | null = null;
  try {
    p = await speciesProfile(row, asked);
    if (p?.judged) await loadWorldNames();
  } catch (err: any) {
    box.innerHTML = `<p class="muted-note">Could not load the profile: ${escapeHtml(err?.message || err)}</p>`;
    return;
  }
  if (getEl(boxId) !== box || asked !== profileChoice) return;
  if (!p || (!p.rows.length && !p.judged)) { box.innerHTML = ""; return; }
  const { rows, n, months } = p;
  const setName = p.judged ? PROFILE_SETS.find((s) => s.id === p!.set)!.name : "All published records";
  let classes: ClassRow[] = [];
  const wasOpen = box.querySelector("details.profile-box") as HTMLDetailsElement | null;
  const leftOpen = Boolean((box.querySelector("details.prof-left") as HTMLDetailsElement | null)?.open);
  box.innerHTML = `<details class="profile-box"${wasOpen ? (wasOpen.open ? " open" : "") : n >= 3 ? " open" : ""}><summary><strong>Where it has been recorded: conditions</strong>
      <span class="muted"> (${escapeHtml(n)} basin${n === 1 ? "" : "s"})</span></summary>
    ${profileSetsHtml(p, boxId)}
    ${n < 5 ? `<p class="muted-note">Only ${escapeHtml(n)} basin${n === 1 ? "" : "s"}: treat these ranges with care.</p>` : ""}
    ${p.used && p.used.size > n ? `<p class="muted-note">${(p.used.size - n).toLocaleString("en-US")} of them ${p.used.size - n === 1 ? "has" : "have"} no environmental values (small islands), so the ranges are of ${n.toLocaleString("en-US")}.</p>` : ""}
    ${rows.map((r) => profileBarHtml(r, escapeHtml, null)).join("")}
    <div data-prof-classes></div>
    ${months ? `<p class="muted-note" style="margin-top:0.4rem">Median of these basins, by month:</p>${bothSides(row) ? `<p class="muted-note">${BOTH_SIDES}</p>` : seasonsLine(months.t && months.p ? { air_temp_c: months.t, precip_mm: months.p } : {}, true)}${monthlyTableHtml({ air_temp_c: months.t || [], precip_mm: months.p || [] }, escapeHtml, false)}` : ""}
    <div class="btn-row"><button type="button" class="btn btn-small btn-ghost" id="${boxId}-csv">Download CSV</button>
      ${p.judged ? `<button type="button" class="btn btn-small btn-ghost" id="${boxId}-basins" title="Every basin with records: used or left out, why, and its own values">Table of basins (CSV)</button>` : ""}</div>
    <p class="muted-note">${escapeHtml(PROFILE_ABOUT)} ${p.judged ? "Native and introduced are our best estimates by published lists and rules, as on the river pages; no expert has reviewed them. " : ""}Source: BasinATLAS v1.0, ${escapeHtml(levelLabel(Number((state.manifest?.layers as any).profiles.level)).toLowerCase())}.</p></details>`;
  const left = box.querySelector("details.prof-left") as HTMLDetailsElement | null;
  if (left && leftOpen) left.open = true;
  const file = String(row.name).replace(/[^A-Za-z0-9]+/g, "-").toLowerCase();
  getEl(`${boxId}-csv`)?.addEventListener("click", () => downloadBlob(new Blob([profileCsv(rows, row.name, n, classes, setName) + tableSource(`basins used: ${setName || "all with records"}`, PROFILE_ABOUT)], { type: "text/csv" }), `profile-${file}.csv`));
  const j = p.judged, set = p.set;
  if (j) getEl(`${boxId}-basins`)?.addEventListener("click", () => downloadBlob(new Blob([basinsCsv(row.name, j.uses, set, j.env, j.columns, (id) => useBasinName(j, id)) + tableSource()], { type: "text/csv" }), `profile-basins-${file}.csv`));
  box.querySelectorAll(`input[name="${boxId}-set"]`).forEach((el: any) => el.addEventListener("change", () => {
    profileChoice = el.value as ProfileSet;
    const other = boxId === "profile-box" ? "sr-profile" : "profile-box"; // the panel and the open report show one choice
    if (getEl(other)?.querySelector(".prof-sets")) void renderProfileBox(row, other);
    if (getEl("sr-habitat") && state.report) void fillSpeciesHabitat(row, state.report);
    void renderProfileBox(row, boxId).then(() => (getEl(boxId)?.querySelector(`input[value="${profileChoice}"]`) as HTMLElement | null)?.focus());
  }));
  const slot = box.querySelector("[data-prof-classes]");
  classes = await speciesClasses(row.key, p.used).catch(() => []);
  if (slot && slot.isConnected) slot.innerHTML = classes.map((c) => classRowHtml(c, escapeHtml)).join("");
}

/** Basin card: how this basin compares with the selected species' basins (single species only). */
async function basinVsSpeciesHtml(props: any): Promise<string> {
  const rows0 = selectedRows();
  if (rows0.length !== 1 || !(state.manifest?.layers as any)?.profiles) return "";
  const sp = rows0[0];
  const p = await speciesProfile(sp, profileChoice).catch(() => null);
  if (!p) return "";
  const rows = p.rows;
  if (!rows.length) return "";
  const words: Record<string, any> = { air_temp_c: { more: "warmer", less: "colder" }, precip_mm: { more: "wetter", less: "drier" },
    elevation_m: { more: "higher", less: "lower" }, aridity_index: { more: "more humid", less: "more arid" } };
  const notes: string[] = [];
  const bars: string[] = [];
  for (const r of rows) {
    const v = profileConv(r.key, props[`env_${r.key}`]);
    if (v === null || v === undefined) continue;
    const t = profileCompare(r, v, words[r.key]);
    if (t) notes.push(`<li>${escapeHtml(r.label)}: ${escapeHtml(fmt(v))} ${escapeHtml(r.unit)}, ${escapeHtml(t)}</li>`);
    if (["air_temp_c", "precip_mm", "elevation_m"].includes(r.key)) bars.push(profileBarHtml(r, escapeHtml, v));
  }
  return `<div class="profile-compare"><h3>Compared with the basins of <em>${escapeHtml(sp.name)}</em></h3>
    ${bars.join("")}
    ${notes.length ? `<ul class="prof-notes">${notes.join("")}</ul>` : `<p class="muted-note">Within the usual range of these basins for every value.</p>`}
    <p class="muted-note">The dot is this basin. The ranges are of ${escapeHtml(p.set === "native" ? `its ${p.n.toLocaleString("en-US")} documented or presumed native basins` : p.set === "checked" ? `the ${p.n.toLocaleString("en-US")} basins whose records pass our checks` : `all ${p.n.toLocaleString("en-US")} basins with a record`)}, not what it tolerates.</p></div>`;
}

// --- Stage 15 part 3: other species recorded in the same basins ------------------------------

let cooccurDoc: any = null;

/** cooccurrence.json for this release, once; null when the map has none. */
async function ensureCooccur(): Promise<any> {
  const layer: any = state.manifest ? (state.manifest.layers as any).cooccurrence : null;
  if (!layer) return null;
  if (!cooccurDoc || cooccurDoc.release_version !== state.manifest?.current_version) {
    cooccurDoc = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, layer.path), 30000);
  }
  return cooccurDoc;
}

/** The same for one species, counted over the basins that pass the checks (recordquality.ts): a released population in Singapore
 *  does not make Asian fishes the company of a Brazilian cichlid. The build's file, every record in, where the checks cannot be made. */
async function cooccurFor(row: any): Promise<any> {
  const j = await judgedBasins(row).catch(() => null);
  const rows = state.spread.doc?.species, layer: any = (state.manifest?.layers as any)?.cooccurrence;
  if (!j || !rows || !j.uses.some((u) => u.passes) || Number(layer?.level) !== Number(state.spread.doc.level)) return ensureCooccur();
  j.company ??= companions(rows, String(row.key), new Set(j.uses.filter((u) => u.passes).map((u) => u.id)), (k) => liteOf(speciesLiteDoc, k).away);
  return { species: { [String(row.key)]: j.company } };
}

function genusOfRow(row: any): string {
  return String(row.genus || String(row.name || "").split(" ")[0] || "");
}

async function renderCoBox(row: any): Promise<void> {
  const box = getEl("co-box");
  const layer: any = state.manifest ? (state.manifest.layers as any).cooccurrence : null;
  if (!box || !layer) return;
  box.innerHTML = `<p class="muted-note">Loading species recorded in the same basins…</p>`;
  let cooccurDoc: any = null;
  try {
    cooccurDoc = await cooccurFor(row);
  } catch (err: any) {
    if (getEl("co-box") === box) box.innerHTML = `<p class="muted-note">Could not load: ${escapeHtml(err?.message || err)}</p>`;
    return;
  }
  if (getEl("co-box") !== box) return;
  const own = basinsOf(cooccurDoc, row.key);
  const rows = coRecorded(cooccurDoc, row.key, state.speciesRows, 12);
  if (!rows.length) {
    box.innerHTML = own ? `<p class="muted-note">No other species recorded in its ${own} basin${own === 1 ? "" : "s"}.</p>` : "";
    return;
  }
  box.innerHTML = `<div class="co-box"><h3>Recorded in the same basins</h3>
    <ol class="co-list">${rows.map((r) => `<li><button type="button" class="link-button" data-co-key="${escapeHtml(r.key)}"><em>${escapeHtml(r.name)}</em></button>
      ${r.iucn ? `<span class="iucn-badge iucn-${escapeHtml(r.iucn)}">${escapeHtml(r.iucn)}</span>` : ""}
      <div class="muted-note">${escapeHtml(shareText(r, own))}${r.family && r.family !== row.family ? ` · ${escapeHtml(r.family)}` : ""}</div></li>`).join("")}</ol>
    ${(() => {
      // 2026-12-13: its own genus among them, from the file's whole list
      const g = genusOfRow(row);
      const cong = sameGenus(cooccurDoc, row.key, state.speciesRows, g, 8);
      return cong.length ? `<p class="muted-note"><strong>Same genus in its basins:</strong> ${cong.map((c) => `<button type="button" class="link-button" data-co-key="${escapeHtml(c.key)}"><em>${escapeHtml(c.name)}</em></button> (${escapeHtml(c.shared)})`).join(", ")}</p>` : "";
    })()}
    <div class="btn-row"><button type="button" class="btn btn-small btn-ghost" id="co-show">Show with the top 5 on the map</button>
      ${embedMode ? "" : `<button type="button" class="btn btn-small btn-primary" id="co-community" title="Opens the basin with the most records of this species: its native species, with filters by size, food and habits">Explore this basin's community</button>`}</div>
    <p class="muted-note">${escapeHtml(COOCCUR_ABOUT)} Counted on ${escapeHtml(levelLabel(Number(layer.level)).toLowerCase())}.</p></div>`;
  box.querySelectorAll("[data-co-key]").forEach((el: any) => el.addEventListener("click", () => {
    const entry = state.taxonEntries.find((e) => e.kind === "species" && String(e.speciesKeys[0]) === String(el.dataset.coKey));
    if (entry) applySelection(entry);
  }));
  getEl("co-community")?.addEventListener("click", async (e: any) => {
    const b = e.currentTarget;
    b.disabled = true;
    b.textContent = "Finding its main basin…";
    const doc: any = await ensureSpeciesBasins().catch(() => null);
    const hid = homeBasin((doc && doc.species && doc.species[String(row.key)]) || []);
    b.disabled = false;
    b.textContent = "Explore this basin's community";
    if (hid) await openCommunity(hid);
  });
  getEl("co-show")?.addEventListener("click", () => showTogether(row, rows));
}

function showTogether(row: any, rows: any[]): void {
  // Keys in the file are strings; species rows keep the release's own key type (numbers for the Backbone).
  const want = new Set(groupKeys(row.key, rows, 5).map(String));
  const keys = state.speciesRows.filter((r) => want.has(String(r.key))).map((r) => r.key);
  applySelection({ kind: "group", label: `${row.name} and 5 species recorded in the same basins`, detail: "", speciesKeys: keys,
    norm: "" } as any);
}

// --- Stage 15 part 2: downstream basins at risk ----------------------------------------------

function riskAvailable(): any {
  const layers: any = state.manifest ? state.manifest.layers : null;
  const sb = layers ? layers.species_basins : null;
  if (!sb || !layers.network) return null;
  const level = String(sb.level).padStart(2, "0");
  return layers.network[level] ? { sb, level } : null;
}

function renderRiskBox(): void {
  const box = getEl("risk-box");
  if (!box) return;
  const av = riskAvailable();
  if (!av || !state.selection || !selectedRows().some((r) => Number(r.occurrence_count) > 0)) { box.innerHTML = ""; return; } // nothing to start from
  const t = state.trace;
  const on = t.kind === "risk";
  box.innerHTML = `<div class="risk-box">
      <div class="btn-row"><button type="button" class="btn btn-small" id="risk-run">${on ? "Update" : "Downstream basins at risk"}</button>
        <select id="risk-basis" aria-label="Start from">
          <option value="intro"${t.basis !== "all" ? " selected" : ""}>from records stated as introduced</option>
          <option value="all"${t.basis === "all" ? " selected" : ""}>from every basin with records</option>
        </select></div>
      ${on ? riskResultHtml() : `<p class="muted-note">Follows the river network downstream and lists connected basins with no record yet.</p>`}
    </div>`;
  getEl("risk-run")?.addEventListener("click", () => void runRisk(String((getEl("risk-basis") as any)?.value || "intro")));
  getEl("risk-clear")?.addEventListener("click", () => { clearTrace(); renderRiskBox(); });
  getEl("risk-zoom")?.addEventListener("click", () => zoomToTrace());
  getEl("risk-csv")?.addEventListener("click", () => downloadRiskCsv());
  box.querySelectorAll("[data-risk-basin]").forEach((el: any) => el.addEventListener("click", () => {
    const cache = state.networks[state.trace.level];
    const b = cache && cache.net ? cache.net.byId.get(String(el.dataset.riskBasin)) : null;
    if (b && state.mapInstance) state.mapInstance.flyTo({ center: [b.lon, b.lat], zoom: Math.max(state.mapInstance.getZoom(), 7) });
  }));
  box.querySelectorAll("[data-risk-dam]").forEach((el: any) => el.addEventListener("click", () => {
    const d = state.trace.dams ? state.trace.dams.dams[Number(el.dataset.riskDam)] : null;
    if (d && state.mapInstance) state.mapInstance.flyTo({ center: [d.lon, d.lat], zoom: Math.max(state.mapInstance.getZoom(), 7) });
  }));
}

/** A basin of the screen by its river's name, or its number until the names are loaded. */
const riskBasinName = (id: string): string => nameOfBasin(basinNames, { hybas_id: id })?.name || `Basin ${id}`;

/** 2026-12-24: the dams on the way, under the list of basins. */
function riskDamsHtml(res: any, dams: any): string {
  const line = dams ? damsSummary(res, dams) : "";
  if (!line) return "";
  const rows = dams.dams.slice(0, 8).map((d: any, i: number) => `<li><button type="button" class="link-button" data-risk-dam="${i}">${escapeHtml(d.name || `Unnamed dam, ${riskBasinName(d.basin)}`)}</button>
      <span class="muted">${d.steps} step${d.steps === 1 ? "" : "s"} downstream${d.beyond ? `, ${d.beyond} basin${d.beyond === 1 ? "" : "s"} without a record beyond it` : ""}</span></li>`).join("");
  return `<p class="muted-note risk-dams"><strong>Dams on the way.</strong> ${escapeHtml(line)}</p>
    ${rows ? `<ul class="risk-list">${rows}</ul>${dams.dams.length > 8 ? `<p class="muted-note">…and ${dams.dams.length - 8} more on the map.</p>` : ""}` : ""}
    <details class="muted-note"><summary>What a dam changes</summary>${escapeHtml(DAMS_ABOUT)} ${escapeHtml(DAMS_CREDIT)}.</details>`;
}

function riskResultHtml(): string {
  const res = state.trace.risk;
  if (!res) return "";
  const dams = state.trace.dams;
  const passed = (id: string) => { const n = dams ? dams.before.get(id) || 0 : 0; return n ? `, beyond ${n} dam${n === 1 ? "" : "s"}` : ""; };
  const rows = res.atRisk.slice(0, 12).map((r: any) => `<li><button type="button" class="link-button" data-risk-basin="${escapeHtml(r.id)}" title="Basin ${escapeHtml(r.id)}">${escapeHtml(riskBasinName(r.id))}</button>
      <span class="muted">${escapeHtml(r.steps)} step${r.steps === 1 ? "" : "s"} downstream${passed(String(r.id))}</span></li>`).join("");
  return `<p class="muted-note risk-summary">${escapeHtml(state.trace.summary)}</p>
    ${rows ? `<ol class="risk-list">${rows}</ol>${res.atRisk.length > 12 ? `<p class="muted-note">…and ${res.atRisk.length - 12} more in the CSV.</p>` : ""}` : ""}
    <div class="legend-bands risk-legend"><span><i style="background:${RISK_SOURCE}"></i>source</span><span><i style="background:${RISK_COLORS[0]}"></i>next downstream</span>
      <span><i style="background:${RISK_COLORS[4]}"></i>far downstream</span><span><i style="background:${RISK_RECORDED}"></i>already recorded</span>${dams && dams.dams.length ? `<span><i class="risk-dam-dot" style="background:${DAM_COLOR}"></i>dam</span>` : ""}</div>
    ${riskDamsHtml(res, dams)}
    <div class="btn-row"><button type="button" class="btn btn-small btn-ghost" id="risk-zoom">Zoom to it</button>
      <button type="button" class="btn btn-small btn-ghost" id="risk-csv">Download CSV</button>
      <button type="button" class="btn btn-small btn-ghost" id="risk-clear">Clear</button></div>
    <p class="muted-note">${escapeHtml(RISK_ABOUT)} Shown on ${escapeHtml(levelLabel(Number(state.trace.level)).toLowerCase())}.</p>`;
}

// --- 2026-12-15: basins with a similar climate (climatematch.ts) ---------------------------------------------

const cm: any = { url: "", table: null, loading: null, key: "", basis: "native", min: 8, res: null, rows: [], label: "", error: "",
  regions: null, regionsKey: "" };

/** The species' rows in species_basins.json, or null until the file is loaded. */
function climateSpeciesRows(key: any): any[] | null {
  const doc = state.spread.doc;
  return doc && doc.species ? doc.species[String(key)] || [] : null;
}

/** 2026-12-26: the rows the chosen basins leave, once they are judged (judgedBasins); `keep`: null before, or for every basin. */
function climateRows(key: any, rows: any[], basis: string): { rows: any[]; keep: Set<string> | null } {
  const j = judged && judged.key === String(key) ? judged.doc : null;
  if (!j || basis === "all") return { rows, keep: null };
  const keep = new Set(basinsOfSet(j.uses, basis === "checked" ? "checked" : "native").map((b) => b.id));
  return { rows: rows.filter((r) => keep.has(String(r[0]))), keep };
}

/** The regions ticked for this species: the reader's choice, else the regions with its earliest records. */
function climateRegions(key: any, rows: any[], native = false): Set<string> {
  const now = `${key} ${cm.basis} ${native}`;
  if (cm.regionsKey !== now || !cm.regions) {
    const stats = regionStats(rows);
    cm.regions = native && cm.basis === "native" ? new Set(stats.map((r) => r.code)) : defaultRegions(stats);
    cm.regionsKey = now;
  }
  return cm.regions;
}

function climateRegionsHtml(key: any): string {
  const rows = climateSpeciesRows(key);
  if (!rows) return ""; // shown once the basin list is loaded (by the first run, not on selection: it can be several MB)
  const own = climateRows(key, rows, cm.basis);
  const stats = regionStats(own.rows);
  if (stats.length < 2) return "";
  const ticked = climateRegions(key, own.rows, Boolean(own.keep));
  return `<fieldset class="cm-regions"><legend>Climate from</legend>
    ${stats.map((r) => `<label><input type="checkbox" data-cm-region="${escapeHtml(r.code)}"${ticked.has(r.code) ? " checked" : ""} />
      ${escapeHtml(r.name)} <small>${escapeHtml(r.basins.toLocaleString("en-US"))} basin${r.basins === 1 ? "" : "s"}${r.onset ? ` · in ${Math.min(ONSET_BASINS, r.basins)} basin${Math.min(ONSET_BASINS, r.basins) === 1 ? "" : "s"} by ${escapeHtml(r.onset)}` : ""}</small></label>`).join("")}
    <p class="muted-note">${escapeHtml(own.keep && cm.basis === "native" ? "Regions with documented or presumed native basins, by the rules of the river pages: our best estimate, not a published range." : REGION_DEFAULT_NOTE)}</p></fieldset>`;
}

function climateAvailable(): any {
  const layers: any = state.manifest ? state.manifest.layers : null;
  const sb = layers ? layers.species_basins : null;
  if (!sb || Number(sb.level) !== 6) return null; // the climate table is level 6
  return { level: "06" };
}

function climateUrl(): string {
  const base = manifestBase(state.manifest);
  return resolveDataUrl(state.publicDataUrl, `/base/${base ? base.id : DEFAULT_BASE}/${CLIMATE_PATH}`);
}

async function ensureClimateTable(): Promise<any> {
  const url = climateUrl();
  if (cm.table && cm.url === url) return cm.table;
  if (!cm.loading || cm.url !== url) {
    cm.url = url;
    cm.loading = fetchJsonWithTimeout(url, 60000).then((doc: any) => (cm.table = parseClimate(doc)));
  }
  return cm.loading;
}

/** Sensitive species: the list of unrecorded basins with a suitable climate is for signed-in reviewers only (AGENTS.md). */
function climateHidden(key: any): boolean {
  if (!sensitiveInfo(state.sensitive, key)) return false;
  const role = signedInRole();
  return role !== "reviewer" && role !== "admin";
}

function climateTitle(key: any): string {
  const intro = (state.spread.doc && state.spread.doc.species ? state.spread.doc.species[String(key)] || [] : []).some((r: any) => Number(r[3]) > 0);
  const griis = state.griis && state.griis.species && state.griis.species[String(key)];
  return intro || griis || /invasive/i.test(String((state.dataset as any)?.theme || "")) ? "Climate screening (exploratory)" : "Similar climates (exploratory)";
}

function renderClimateBox(single: any): void {
  const box = getEl("cm-box");
  if (state.trace.kind === "climate" && (!single || String(single.key) !== cm.key)) { cm.res = null; clearTrace(); }
  if (!box || !single) return;
  if (!climateAvailable() || !(Number(single.occurrence_count) > 0)) { box.innerHTML = ""; return; }
  if (climateHidden(single.key)) {
    box.innerHTML = `<div class="risk-box cm-box"><strong>${escapeHtml(climateTitle(single.key))}</strong>
      <p class="muted-note">Not shown for sensitive species: a list of places with the right climate could point collectors to new sites. Signed-in reviewers can see it.</p></div>`;
    return;
  }
  const on = state.trace.kind === "climate" && cm.res && cm.key === String(single.key);
  box.innerHTML = `<div class="risk-box cm-box">
      <div class="btn-row"><button type="button" class="btn btn-small" id="cm-run">${on ? "Update" : escapeHtml(climateTitle(single.key))}</button>${on ? `<button type="button" class="btn btn-small btn-ghost" id="cm-clear-top">Clear</button>` : ""}
        <select id="cm-basis" aria-label="Climate from">
          <option value="native"${cm.basis === "native" ? " selected" : ""}>from documented or presumed native basins</option>
          <option value="checked"${cm.basis === "checked" ? " selected" : ""}>from basins whose records pass the checks</option>
          <option value="all"${cm.basis === "all" ? " selected" : ""}>from every basin with records</option>
        </select>
        <select id="cm-min" aria-label="Lowest score shown">
          ${[9, 8, 7, 6].map((v) => `<option value="${v}"${cm.min === v ? " selected" : ""}>score ${v} or more</option>`).join("")}
        </select></div>
      <p class="cm-warning">${escapeHtml(MATCH_WARNING)}</p>
      ${climateRegionsHtml(single.key)}
      ${cm.error ? `<p class="muted-note">${escapeHtml(cm.error)}</p>` : on ? climateResultHtml() : `<p class="muted-note">Scores every river basin in the world by how close its air temperature and rainfall through the year are to the basins where it has been recorded, and colors the ones with no record yet.</p>`}
    </div>`;
  getEl("cm-run")?.addEventListener("click", () => {
    cm.basis = String((getEl("cm-basis") as any)?.value || "native");
    cm.min = Number((getEl("cm-min") as any)?.value || 8);
    void runClimateMatch(single);
  });
  ["cm-clear", "cm-clear-top"].forEach((id) => getEl(id)?.addEventListener("click", () => { cm.res = null; clearTrace(); renderClimateBox(single); })); // 2026-12-15: also beside Update
  box.querySelectorAll("[data-cm-region]").forEach((el: any) => el.addEventListener("change", () => {
    const set = new Set<string>(cm.regions || []);
    if (el.checked) set.add(String(el.dataset.cmRegion));
    else set.delete(String(el.dataset.cmRegion));
    cm.regions = set;
    cm.regionsKey = `${single.key} ${cm.basis} ${Boolean(climateRows(single.key, climateSpeciesRows(single.key) || [], cm.basis).keep)}`;
    if (on) {
      cm.basis = String((getEl("cm-basis") as any)?.value || cm.basis);
      cm.min = Number((getEl("cm-min") as any)?.value || cm.min);
      void runClimateMatch(single);
    }
  }));
  getEl("cm-zoom")?.addEventListener("click", () => zoomToClimate());
  getEl("cm-csv")?.addEventListener("click", () => {
    const net = state.networks["06"] ? state.networks["06"].net : null;
    const csv = matchCsv(cm.rows, cm.label, (id) => {
      const b = net ? net.byId.get(id) : null;
      return b ? [b.lon, b.lat] : null;
    }, riskBasinName, state.trace.summary);
    downloadBlob(new Blob([csv + tableSource()], { type: "text/csv" }), `climate-match-${String(cm.label).replace(/[^A-Za-z0-9]+/g, "-").toLowerCase()}.csv`);
  });
  box.querySelectorAll("[data-cm-basin]").forEach((el: any) => el.addEventListener("click", () => {
    const net = state.networks["06"] ? state.networks["06"].net : null;
    const b = net ? net.byId.get(String(el.dataset.cmBasin)) : null;
    const map = state.mapInstance;
    if (!b || !map) return;
    map.flyTo({ center: [b.lon, b.lat], zoom: Math.max(map.getZoom(), 6.5) });
    map.once("moveend", () => { void openBasinAt(b.lon, b.lat); });
  }));
}

async function runClimateMatch(single: any): Promise<void> {
  const av = climateAvailable();
  const box = getEl("cm-box");
  if (!av || !single) return;
  cm.error = "";
  if (box) box.innerHTML = `<div class="risk-box cm-box"><p class="muted-note">Loading the climate of every basin (about 2 MB) and its basins…</p></div>`;
  try {
    const [table, doc, , found] = await Promise.all([ensureClimateTable(), ensureSpeciesBasins(), loadNetwork(av.level, "").catch(() => null), judgedBasins(single), loadWorldNames()]);
    if (!found && cm.basis === "checked") cm.basis = "native";
    if (box) box.innerHTML = `<div class="risk-box cm-box"><p class="muted-note">Comparing ${escapeHtml(table.ids.length.toLocaleString("en-US"))} basins…</p></div>`;
    await new Promise((r) => setTimeout(r, 30));
    const rows: any[] = doc && doc.species ? doc.species[String(single.key)] || [] : [];
    const own = climateRows(single.key, rows, cm.basis);
    if (!own.rows.length && own.keep) throw new Error(cm.basis === "native" ? "None of its basins is documented or presumed native; choose another set of basins." : "No basin's records pass the checks; choose every basin with records.");
    const stats = regionStats(own.rows);
    const regions = climateRegions(single.key, own.rows, Boolean(own.keep));
    const all = stats.every((r) => regions.has(r.code));
    const names = all ? [] : stats.filter((r) => regions.has(r.code)).map((r) => r.name);
    if (!regions.size) throw new Error("Tick at least one region under Climate from.");
    const src = sourceBasins(rows, cm.basis, all ? null : regions, own.keep);
    if (!src.ids.length && cm.basis !== "all") throw new Error("Every basin with records in the ticked regions has records stated as introduced; tick another region or choose every basin with records.");
    cm.res = climateMatch(table, src.ids, src.recorded, src.left);
    cm.rows = matchRows(table, cm.res, cm.min);
    cm.key = String(single.key);
    cm.label = String(single.name || state.selection?.label || single.key);
    const layer = matchLayer(cm.res, cm.rows);
    state.trace = { kind: "climate", level: av.level, id: "", main: "", ids: layer.ids, depth: null,
      summary: matchSummary(cm.res, cm.rows, cm.min, cm.basis === "native" && own.keep ? "judged" : cm.basis, names), color: layer.color };
  } catch (err: any) {
    cm.res = null;
    const msg = String(err?.message || err);
    cm.error = /404|not found/i.test(msg) ? "The climate table is not published yet for this map's basins." : /^(Tick|Every basin|None of|No basin)/.test(msg) ? msg : `Could not work this out: ${msg}`;
    if (state.trace.kind === "climate") clearTrace();
    renderClimateBox(single);
    return;
  }
  if (state.spread.on) setSpread(false); // 2026-12-24: one colouring at a time, so the key matches the map
  applyTraceLayers();
  renderClimateBox(single);
}

function climateResultHtml(): string {
  const res = cm.res;
  if (!res) return "";
  const top = cm.rows.slice(0, 12).map((r: any) => `<li><button type="button" class="link-button" data-cm-basin="${escapeHtml(r.id)}" title="Basin ${escapeHtml(r.id)}">${escapeHtml(riskBasinName(r.id))}</button>
      <span class="muted">${escapeHtml(regionOf(r.id))} · score ${escapeHtml(r.score)}</span></li>`).join("");
  const regions = regionCounts(cm.rows).slice(0, 6).map((g) => `${escapeHtml(g.region)} ${escapeHtml(g.n.toLocaleString("en-US"))}`).join(" · ");
  const left: string[] = [];
  if (res.left.region) left.push(`${res.left.region} in regions not ticked`);
  if (res.left.introduced) left.push(`${res.left.introduced} ${judged?.doc && judged.key === cm.key ? "introduced, possibly introduced or uncertain" : "with records stated as introduced"}`);
  if (res.left.single) left.push(`${res.left.single} with a single record`);
  if (res.left.noClimate) left.push(`${res.left.noClimate} without climate values`);
  return `<p class="muted-note risk-summary">${escapeHtml(state.trace.summary)}${left.length ? ` Left out: ${escapeHtml(left.join(", "))}.` : ""}</p>
    ${res.sources.length && res.sources.length < 5 ? `<p class="muted-note">Only ${escapeHtml(res.sources.length)} basin${res.sources.length === 1 ? "" : "s"}: its real range of climates is probably wider.</p>` : ""}
    ${regions ? `<p class="muted-note">By region: ${regions}</p>` : ""}
    ${top ? `<ol class="risk-list">${top}</ol>${cm.rows.length > 12 ? `<p class="muted-note">…and ${escapeHtml((cm.rows.length - 12).toLocaleString("en-US"))} more in the CSV.</p>` : ""}` : ""}
    <div class="legend-bands risk-legend"><span><i style="background:${SOURCE_COLOR}"></i>its climate from</span><span><i style="background:${RECORDED_COLOR}"></i>other basins with records</span>
      <span><i style="background:${SCORE_COLORS[10]}"></i>10</span><span><i style="background:${SCORE_COLORS[8]}"></i>8</span><span><i style="background:${SCORE_COLORS[6]}"></i>6</span></div>
    <div class="btn-row"><button type="button" class="btn btn-small btn-ghost" id="cm-zoom">Zoom to the best matches</button>
      <button type="button" class="btn btn-small btn-ghost" id="cm-csv">Download CSV</button>
      <button type="button" class="btn btn-small btn-ghost" id="cm-clear">Clear</button></div>
    <p class="muted-note">${escapeHtml(MATCH_ABOUT)} Shown on ${escapeHtml(levelLabel(6).toLowerCase())}.</p>`;
}

function zoomToClimate(): void {
  const net = state.networks["06"] ? state.networks["06"].net : null;
  const map = state.mapInstance;
  if (!net || !map) return;
  const ids = [...cm.res.sources, ...cm.rows.slice(0, 200).map((r: any) => r.id)];
  const b = traceBounds(net, ids);
  if (b) map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 40, maxZoom: 8, duration: 600 });
}

// --- Stage 18 part 4: "introduced?" for submissions outside a species' known basins -------------

let basinTile: any = null; // basin vector tiles by (level key, part, z, x, y), set once the map exists

async function submissionRangeCheck(name: string, lat: number, lon: number): Promise<any> {
  const keys = keysForName(state.taxonEntries, name);
  const lvl: any = state.levels.find((l) => l.primary) || null;
  if (!keys.length || !lvl || !basinTile || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const doc = await ensureSpeciesBasins();
  if (!doc || Number(doc.level) !== Number(lvl.level)) return null;
  const hits = await assignLevel([[lon, lat]], lvl.pmtiles || [], (part: any) => Math.min(Number(part.max_zoom ?? lvl.maxZoom ?? 10), 12),
    lvl.sourceLayer || "basins", (pi: number, z: number, x: number, y: number) => basinTile(lvl.key, pi, z, x, y), 0, undefined);
  const basinId = hits && hits[0] ? String(hits[0].hybas_id) : null;
  const res = rangeStatus(doc, keys, basinId);
  const row = state.speciesRows.find((r) => String(r.key) === String(keys[0]));
  const label = row ? row.name : name;
  return { status: res.status, basinId, question: rangeQuestion(res, label, basinId, `level ${lvl.level}`) };
}

// 2026-12-14: where each species name was published (Catalogue of Life), loaded the first time a species is opened
let speciesRefsDoc: any = undefined;
let speciesRefsLoading: Promise<any> | null = null;

function ensureSpeciesRefs(): Promise<any> {
  if (speciesRefsDoc !== undefined) return Promise.resolve(speciesRefsDoc);
  const path: any = state.manifest ? (state.manifest.layers as any).species_refs : null;
  if (!path) return Promise.resolve(null);
  if (!speciesRefsLoading) {
    speciesRefsLoading = fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, path), 20000)
      .then((doc: any) => { speciesRefsDoc = doc && doc.species ? doc : null; return speciesRefsDoc; })
      .catch(() => { speciesRefsDoc = null; return null; })
      .finally(() => { speciesRefsLoading = null; });
  }
  return speciesRefsLoading;
}

/** The "Original description" line of a species panel: filled now if the file is loaded, else once it is. */
function originalDescriptionHtml(key: any): string {
  if (speciesRefsDoc !== undefined) {
    const html = publishedInHtml(publishedInFor(speciesRefsDoc, key), escapeHtml, String(key));
    return html ? `<div class="muted-note orig-desc">${html}</div>` : "";
  }
  if (!(state.manifest && (state.manifest.layers as any).species_refs)) return "";
  void ensureSpeciesRefs().then(() => {
    document.querySelectorAll<HTMLElement>(".orig-desc[data-orig-key]").forEach((el) => {
      const html = publishedInHtml(publishedInFor(speciesRefsDoc, el.dataset.origKey), escapeHtml, el.dataset.origKey);
      if (html) { el.innerHTML = html; el.removeAttribute("data-orig-key"); } else el.remove();
    });
  });
  return `<div class="muted-note orig-desc" data-orig-key="${escapeHtml(String(key))}"></div>`;
}

async function ensureSpeciesBasins(): Promise<any> {
  const layer: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  if (!layer) return null;
  if (!state.spread.doc) {
    const release = thisRelease();
    const [doc, guessed] = await Promise.all([fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, layer.path), 30000), guessedPlaces()]);
    state.spread.doc = basinsWithout(doc, ...release, guessed);
  }
  return state.spread.doc;
}

let damBasins: Promise<Record<string, any[]> | null> | null = null;
/** dams.json, kept once read; null if it cannot be read (the screen then goes without them). Its basins are level 6. */
function loadDams(level: string): Promise<Record<string, any[]> | null> {
  if (level !== "06") return Promise.resolve(null);
  damBasins ??= fetchJsonWithTimeout("/dams.json", 15000).then((doc: any) => (doc && doc.basins) || null).catch(() => { damBasins = null; return null; });
  return damBasins;
}

async function runRisk(basis: string): Promise<void> {
  const av = riskAvailable();
  const box = getEl("risk-box");
  if (!av || !state.selection) return;
  if (box) box.innerHTML = `<p class="muted-note">Loading first-record years and the river network…</p>`;
  let net: any = null;
  try {
    const doc = await ensureSpeciesBasins();
    const damsLoad = loadDams(av.level);
    net = await loadNetwork(av.level, "");
    const basins = spreadBasins(doc, spreadKeys());
    const recorded = new Set(basins.map((b) => b.id));
    const sources = (basis === "all" ? basins : basins.filter((b) => b.introduced > 0)).map((b) => b.id);
    const res = downstreamAtRisk(net, recorded, sources);
    const damsAt = await damsLoad;
    const naming = Promise.all([loadWorldNames(), res.sources.some(northAmerican) ? loadHucNames(av.level) : undefined]).catch(() => undefined);
    await Promise.race([naming, new Promise<void>((done) => { setTimeout(done, 2500); })]);
    const layer = riskLayer(res);
    state.trace = { kind: "risk", level: av.level, id: "", main: "", ids: layer.ids, depth: null,
      summary: riskSummary(res, basis), color: layer.color, risk: res, basis, dams: damsAt ? damsOnTheWay(net, res, damsAt) : null };
  } catch (err: any) {
    if (box) box.innerHTML = `<p class="muted-note">Could not work this out: ${escapeHtml(err?.message || err)}</p>`;
    return;
  }
  if (state.spread.on) setSpread(false); // 2026-12-24: as for the climate match
  applyTraceLayers();
  renderRiskBox();
  scheduleUrlSync();
}

function downloadRiskCsv(): void {
  const t = state.trace;
  const cache = state.networks[t.level];
  if (t.kind !== "risk" || !t.risk || !cache) return;
  const label = state.selection ? state.selection.label : "";
  const blob = new Blob([riskCsv(t.risk, cache.net, label, t.dams || null) + tableSource(`level ${Number(t.level)} basins`)], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `downstream-at-risk-${label.replace(/[^A-Za-z0-9]+/g, "-").toLowerCase() || "selection"}.csv`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

// --- Stage 14 part 4: spread over time -----------------------------------------------------

function spreadKeys(): any[] {
  if (!state.selection) return [];
  return state.selection.speciesKeys.filter((k: any) => !state.hiddenSpecies.has(k)).slice(0, 400);
}

function spreadLegendHtml(): string {
  const st = spreadStats(state.spread.basins, state.spread.until);
  const label = state.selection ? state.selection.label : "";
  return `<div class="legend-title">First recorded in basin: <em>${escapeHtml(label)}</em></div>
    <ul class="legend-bands">${SPREAD_BANDS.labels.map((l, i) => `<li><span class="legend-swatch" style="background:${SPREAD_BANDS.colors[i]}"></span>${escapeHtml(l)}</li>`).join("")}
      ${state.spread.until ? "" : `<li><span class="legend-swatch" style="background:${SPREAD_UNDATED}"></span>Undated records only</li>`}</ul>
    <div class="legend-sub">${state.spread.until ? `Reached by ${escapeHtml(state.spread.until)}: ` : ""}${escapeHtml(st.shown)} of ${escapeHtml(st.total)} basins · ${escapeHtml(levelLabel(Number(state.spread.level)))}</div>
    <div class="legend-about">${escapeHtml(SPREAD_ABOUT)}</div>
    <div class="legend-sub">GBIF occurrence download doi:${escapeHtml(state.manifest?.provenance?.gbif_doi || "")}</div>`;
}

function stopSpreadPlay(): void {
  if (state.spread.playing) clearInterval(state.spread.playing);
  state.spread.playing = null;
}

async function startSpread(until: number): Promise<void> {
  const layer: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  const box = getEl("spread-box");
  if (!layer || !layer.path || !state.selection) return;
  state.spread.level = String(layer.level).padStart(2, "0");
  if (box) box.innerHTML = `<p class="muted-note">Loading first-record years…</p>`;
  if (!state.spread.doc) {
    try {
      state.spread.doc = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, layer.path), 30000);
    } catch (err: any) {
      if (box) box.innerHTML = `<p class="muted-note">Could not load first-record years: ${escapeHtml(err?.message || err)}</p>`;
      return;
    }
  }
  state.spread.until = until;
  if (state.trace.kind === "climate" || state.trace.kind === "risk") { // 2026-12-24: one colouring at a time
    cm.res = null;
    clearTrace();
    const rows = selectedRows();
    if (rows.length === 1) renderClimateBox(rows[0]);
    renderRiskBox();
  }
  setSpread(true);
  scheduleUrlSync();
}

function setSpread(on: boolean): void {
  stopSpreadPlay();
  const was = state.spread.on;
  state.spread.on = on;
  if (was !== on) scheduleUrlSync(); // 2026-12-21: ✕ on the strip left sp= in the address (staging test)
  if (on) state.spread.basins = spreadBasins(state.spread.doc, spreadKeys());
  syncMapFiltersAndLayers();
  applyBasinPaint();
  renderSpreadBox();
}

/** The taxon card's Spread over time box and, on the map, the Through time strip (2026-12-21). */
function renderSpreadBox(): void {
  renderSpreadPanel();
  renderTimeStrip();
}

function renderSpreadPanel(): void {
  const box = getEl("spread-box");
  const layer: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  if (!box) return;
  if (!layer || !layer.path || !state.selection || !selectedRows().some((r) => Number(r.occurrence_count) > 0)) {
    box.innerHTML = "";
    if (state.spread.on && !state.selection) setSpread(false);
    return;
  }
  state.spread.level = String(layer.level).padStart(2, "0");
  if (!state.spread.on) {
    box.innerHTML = `<button type="button" class="btn btn-small" id="spread-on">Spread over time</button>
      <span class="muted-note"> color basins by the year this was first recorded there</span>`;
    getEl("spread-on")?.addEventListener("click", () => void startSpread(0));
    return;
  }
  state.spread.basins = spreadBasins(state.spread.doc, spreadKeys());
  if (!state.spread.playing) applyBasinPaint();
  const range = spreadRange(state.spread.basins);
  const st = spreadStats(state.spread.basins, state.spread.until);
  const decades = spreadByDecade(state.spread.basins);
  const maxD = Math.max(1, ...decades.map((d) => d.basins));
  const until = state.spread.until || (range ? range[1] : 0);
  box.innerHTML = `<div class="spread-box">
      <div class="btn-row"><strong>Spread over time</strong>
        <button type="button" class="btn btn-small btn-ghost" id="spread-off">Back to the basin colors</button></div>
      ${range ? `<label for="spread-year" class="muted-note">Basins reached by <strong id="spread-year-label">${escapeHtml(state.spread.until || "all years")}</strong>:
          <span id="spread-count">${escapeHtml(st.shown)} of ${escapeHtml(st.total)}</span></label>
        <div class="spread-controls">
          <button type="button" class="btn btn-small" id="spread-play" aria-label="${state.spread.playing ? "Pause" : "Play"}">${state.spread.playing ? "❚❚" : "▶"}</button>
          <input id="spread-year" type="range" min="${range[0]}" max="${range[1]}" step="1" value="${until}" />
          <button type="button" class="btn btn-small btn-ghost" id="spread-all">All</button>
        </div>
        <div class="spread-decades" role="img" aria-label="Basins first reached per decade">${decades.map((d) => `<span title="${d.decade}s: ${d.basins} basin${d.basins === 1 ? "" : "s"}" style="height:${Math.max(3, Math.round((d.basins / maxD) * 100))}%;background:${spreadColor(d.decade + 5)}"></span>`).join("")}</div>
        <div class="spread-axis"><span>${decades.length ? decades[0].decade : ""}s</span><span>${decades.length ? decades[decades.length - 1].decade : ""}s</span></div>`
      : `<p class="muted-note">Only undated records for this selection.</p>`}
      ${st.introduced ? `<p class="muted-note">${escapeHtml(st.introduced)} of these basins have records stated as introduced.</p>` : ""}
      <p class="muted-note">${escapeHtml(SPREAD_ABOUT)} Shown on ${escapeHtml(levelLabel(Number(state.spread.level)).toLowerCase())}.</p>
    </div>`;
  getEl("spread-off")?.addEventListener("click", () => setSpread(false));
  const slider = getEl("spread-year");
  slider?.addEventListener("input", () => { stopSpreadPlay(); setSpreadYear(Number((slider as any).value)); renderSpreadBox(); });
  getEl("spread-all")?.addEventListener("click", () => { stopSpreadPlay(); setSpreadYear(0); renderSpreadBox(); });
  getEl("spread-play")?.addEventListener("click", () => toggleSpreadPlay());
}

/** 2026-12-21: one year of Spread over time on the map, the panel and the map strip (was inside renderSpreadBox). */
function setSpreadYear(y: number): void {
  state.spread.until = y;
  applyBasinPaint();
  const range = spreadRange(state.spread.basins);
  const s2 = spreadStats(state.spread.basins, y);
  const label = String(y || "all years");
  const count = `${s2.shown} of ${s2.total}`;
  const value = String(y || (range ? range[1] : 0));
  for (const id of ["spread-year-label", "ts-year"]) { const el = getEl(id); if (el) el.textContent = id === "ts-year" ? String(y || "All years") : label; }
  for (const id of ["spread-count", "ts-count"]) { const el = getEl(id); if (el) el.textContent = id === "ts-count" ? `${count} basins` : count; }
  for (const id of ["spread-year", "ts-slider"]) { const el: any = getEl(id); if (el) el.value = value; }
}

/** Play from the year shown (or the first year) to the last, about 60 steps; pause when playing. */
function toggleSpreadPlay(): void {
  const range = spreadRange(state.spread.basins);
  if (!range) return;
  if (state.spread.playing) { stopSpreadPlay(); renderSpreadBox(); return; }
  let y = state.spread.until && state.spread.until < range[1] ? state.spread.until : range[0];
  const step = Math.max(1, Math.round((range[1] - range[0]) / 60));
  setSpreadYear(y);
  state.spread.playing = setInterval(() => {
    y = Math.min(range[1], y + step);
    setSpreadYear(y);
    if (y >= range[1]) { stopSpreadPlay(); renderSpreadBox(); }
  }, 400);
  renderSpreadBox();
}

/** 2026-12-21: Spread over time on the map itself, under the filter chips: year, Play, a slider and the basins reached.
 * Full site only; the taxon card keeps the decade bars and the notes. */
function renderTimeStrip(): void {
  const strip = getEl("time-strip");
  if (!strip) return;
  const range = state.spread.on && state.selection ? spreadRange(state.spread.basins) : null;
  if (embedMode || !range) {
    strip.classList.add("hidden");
    strip.innerHTML = "";
    positionTimeStrip();
    return;
  }
  const y = state.spread.until;
  const st = spreadStats(state.spread.basins, y);
  strip.innerHTML = `<span class="ts-title">First recorded</span>
    <button type="button" class="ts-btn" id="ts-play" aria-label="${state.spread.playing ? "Pause" : "Play"}">${state.spread.playing ? "❚❚" : "▶"}</button>
    <input id="ts-slider" type="range" min="${range[0]}" max="${range[1]}" step="1" value="${y || range[1]}" aria-label="Year" />
    <strong id="ts-year" class="ts-year">${escapeHtml(y || "All years")}</strong>
    <span id="ts-count" class="ts-count">${escapeHtml(st.shown)} of ${escapeHtml(st.total)} basins</span>
    <button type="button" class="ts-btn ts-text" id="ts-all">All</button>
    <button type="button" class="ts-btn" id="ts-close" aria-label="Back to the basin colors" title="Back to the basin colors">✕</button>`;
  strip.classList.remove("hidden");
  const slider: any = getEl("ts-slider");
  slider?.addEventListener("input", () => { stopSpreadPlay(); setSpreadYear(Number(slider.value)); });
  slider?.addEventListener("change", () => renderSpreadBox());
  getEl("ts-play")?.addEventListener("click", () => toggleSpreadPlay());
  getEl("ts-all")?.addEventListener("click", () => { stopSpreadPlay(); setSpreadYear(0); renderSpreadBox(); });
  getEl("ts-close")?.addEventListener("click", () => setSpread(false));
  positionTimeStrip();
}

/** The strip sits under the chips (or the map tools); "No records in view" goes below whichever is lowest. */
function positionTimeStrip(): void {
  const strip: any = getEl("time-strip");
  const bar: any = getEl("place-bar");
  const barShown = Boolean(bar && !bar.classList.contains("hidden"));
  if (!strip || strip.classList.contains("hidden")) {
    document.body.style.setProperty("--chips-bottom", barShown ? `${bar.offsetTop + bar.offsetHeight + 8}px` : "0px");
    return;
  }
  const top = barShown ? bar.offsetTop + bar.offsetHeight + 6 : toolsBottomPx(strip) + 8;
  strip.style.top = `${Math.max(8, Math.round(top))}px`;
  document.body.style.setProperty("--chips-bottom", `${strip.offsetTop + strip.offsetHeight + 8}px`);
}

/** Should the chip strip offer "▶ Through time"? (a taxon is chosen, the map has first-record years, not yet on) */
function timePillWanted(): boolean {
  const layer: any = state.manifest ? (state.manifest.layers as any).species_basins : null;
  return !embedMode && state.usingMapLibre && Boolean(state.selection) && Boolean(layer && layer.path) && !state.spread.on && selectedRows().some((r) => Number(r.occurrence_count) > 0);
}

// --- 2026-12-12: "All maps": counts, releases, DOIs and citations of every map ------------------------

function openMapsOverview(): void {
  state.report = { kind: "maps" } as any;
  openReportDrawer();
}

function renderMapsOverview(body: any, title: any): void {
  if (title) title.textContent = "All maps";
  getEl("report-full")?.classList.add("hidden"); // no printable version: the CSV and citations are the outputs
  const ds = state.datasets.length ? state.datasets : (state.dataset ? [state.dataset] : []);
  body.innerHTML = `<p class="muted-note">Reading each map's release…</p>`;
  void Promise.all(ds.map((d: any) => mapManifest(d).then((m) => [d.id, m] as [string, any]))).then((pairs) => {
    if (!state.report || (state.report as any).kind !== "maps") return;
    const manifests: Record<string, any> = Object.fromEntries(pairs);
    const rows = overviewRows(ds, manifests);
    const t = overviewTotals(rows);
    const current = state.dataset ? state.dataset.id : "default";
    const fmt = (n: number) => (n ? n.toLocaleString("en-US") : "–");
    let lastTheme = "\u0000";
    const trs = rows.map((r) => {
      const head = r.theme !== lastTheme ? `<tr class="ov-theme"><th colspan="5">${escapeHtml(r.theme || "Other")}</th></tr>` : "";
      lastTheme = r.theme;
      const isCur = r.id === current;
      const open = isCur ? `<strong>${escapeHtml(r.title)}</strong> <span class="muted">(this map)</span>`
        : `<a href="${escapeHtml(r.id === "default" ? "?" : `?dataset=${encodeURIComponent(r.id)}`)}">${escapeHtml(r.title)}</a>`;
      const ov = !isCur && state.usingMapLibre
        ? ` <label class="map-pick-ov"><input type="checkbox" data-ovw-ov="${escapeHtml(r.id)}"${state.overlaySel.includes(r.id) ? " checked" : ""} /> Overlay</label>` : "";
      const doi = r.doi ? `<a href="https://doi.org/${escapeHtml(r.doi)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.doi)}</a>` : "–";
      const cite = `<button type="button" class="link-btn" data-ovw-cite="${escapeHtml(r.id)}">Copy citation</button>`;
      // On a phone the last two columns are hidden and the same details sit under the map's name.
      const compact = `<div class="ov-compact muted-note">${escapeHtml(r.version)} · ${escapeHtml(r.date)} · ${doi} · ${cite}</div>`;
      return `${head}<tr><td>${open}${ov}${compact}</td><td class="num">${escapeHtml(fmt(r.records))}</td><td class="num">${escapeHtml(fmt(r.species))}</td>
        <td class="ov-wide">${escapeHtml(r.version)}<div class="muted-note">${escapeHtml(r.date)}</div></td>
        <td class="ov-wide">${doi}<div>${cite}</div></td></tr>`;
    }).join("");
    body.innerHTML = `
      <div class="metric-grid">
        <div class="metric-tile"><div class="metric-label">Maps</div><div class="metric-value">${escapeHtml(t.maps)}</div></div>
        <div class="metric-tile"><div class="metric-label">Records</div><div class="metric-value">${escapeHtml(t.records.toLocaleString("en-US"))}</div></div>
        <div class="metric-tile"><div class="metric-label">Species (per map)</div><div class="metric-value">${escapeHtml(t.species.toLocaleString("en-US"))}</div></div>
      </div>
      <div class="btn-row"><button id="ovw-csv" class="btn btn-small btn-ghost" type="button">Download list (CSV)</button></div>
      <div class="table-scroll"><table class="species-table maps-overview">
        <thead><tr><th>Map</th><th class="num">Records</th><th class="num">Species</th><th class="ov-wide">Release</th><th class="ov-wide">GBIF download</th></tr></thead>
        <tbody>${trs}</tbody></table></div>
      <section class="report-section method-notes">
        <h3>About these numbers</h3>
        <p class="muted-note">Each map is built from its own GBIF occurrence download, which has its own DOI: cite the DOI of every map
          you use (“Copy citation” gives the full text with the river basin and taxonomy sources). Species are counted per map, so a species
          in two maps counts twice in the total. Records are those placed in or near a river basin under each map's rules.</p>
      </section>`;
    getEl("ovw-csv")?.addEventListener("click", () => {
      downloadBlob(new Blob([overviewCsv(rows, window.location.origin)], { type: "text/csv;charset=utf-8" }), exportFileName("basinmap maps", "csv", new Date()));
    });
    body.querySelectorAll("[data-ovw-cite]").forEach((b: any) => b.addEventListener("click", () => {
      const id = b.getAttribute("data-ovw-cite");
      const row = rows.find((x) => x.id === id);
      const link = `${window.location.origin}/${id === "default" ? "" : `?dataset=${encodeURIComponent(id)}`}`;
      void copyText(citationText(manifests[id], row ? row.title : id, link, isoDate(new Date())), `Citation for ${row ? row.title : id} copied.`);
    }));
    body.querySelectorAll("[data-ovw-ov]").forEach((c: any) => c.addEventListener("change", async () => {
      await setOverlay(c.getAttribute("data-ovw-ov"), Boolean(c.checked));
    }));
  });
}

// --- 2026-12-12: the same basin in the other maps -------------------------------------------------------

const elsewhereCache = new Map<string, Promise<BasinElsewhere[]>>();

interface OtherShard { d: any; status: "ok" | "none" | "unread"; entry: any }
const otherShardCache = new Map<string, Promise<OtherShard[]>>();

/** Does map ``m`` have basins at this detail level (its primary level, or one of its extra levels)? */
function mapHasLevel(m: any, level: string): boolean {
  const lv = (m && m.layers && m.layers.basin_levels) || {};
  if (!Object.keys(lv).length) return level === (state.levels.find((l) => l.primary)?.key ?? "06");
  return Boolean(lv[level]);
}

/** Every other map's own file for this basin: "ok" (its entry), "none" (no records there) or "unread" (it has no
 * basins at this detail, or keeps them in a regional partition the browser does not read). */
let basinMaps: Promise<any> | null = null;
function otherShardsFor(props: any, level: string): Promise<OtherShard[]> {
  const hybas = String(props.hybas_id);
  const key = `${level}:${hybas}`;
  let p = otherShardCache.get(key);
  if (!p) {
    const others = state.datasets.filter((d: any) => !state.dataset || d.id !== state.dataset.id);
    // 2026-12-24: maps known to have nothing here are not asked (basin-maps.json)
    const within = level === "08" ? (String(props.shard_path || "").match(/basins_l08\/(\d{10})\.json$/) || [])[1] || "" : ""; // its level 6 basin
    basinMaps ??= fetchJsonWithTimeout("/basin-maps.json", 8000).catch(() => null);
    p = basinMaps.then((table) => {
    const ask = new Set(isStandIn(props) || levelOfBasin(hybas) !== level ? others : mapsWith(table, [{ id: "", version: "" }, ...others], within || hybas));
    return Promise.all(others.map(async (d: any): Promise<OtherShard> => {
      if (!ask.has(d)) return { d, status: "none", entry: null };
      // 2026-12-24: at levels 3 and 6 a map's list for a basin is always at the same address: no manifest needed (38 of them)
      const at = d.version && !isStandIn(props) && levelOfBasin(hybas) === level && level !== "08" ? basinFile(d.version, hybas) : "";
      if (at) {
        try {
          const entry = await farKnown(shardEntry(await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, at), 8000), hybas), String(d.id), String(d.version), hybas);
          return { d, status: entry ? "ok" : "none", entry };
        } catch (err: any) {
          return { d, status: /^HTTP 404/.test(String(err?.message)) ? "none" : "unread", entry: null };
        }
      }
      let m: any = null;
      try { m = await mapManifest(d); } catch (_e) { m = null; }
      if (!m || !m.layers || !m.layers.basin_shards_template || !mapHasLevel(m, level)) return { d, status: "unread", entry: null };
      const path = basinShardPath(m, hybas, props.shard_path);
      if (!path.endsWith(".json")) return { d, status: "unread", entry: null }; // regional SQLite partitions
      try {
        const doc = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, path), 6000);
        const entry = await farKnown(shardEntry(doc, hybas), String(d.id), String(m.current_version), hybas);
        return { d, status: entry ? "ok" : "none", entry };
      } catch (_err) {
        return { d, status: "none", entry: null }; // no file: no records of that map in this basin
      }
    })); });
    otherShardCache.set(key, p);
  }
  return p;
}

/** What every other map has in this basin: each map's own file for it (a map without records there has none). */
function basinElsewhereFor(props: any, level: string): Promise<BasinElsewhere[]> {
  const hybas = String(props.hybas_id);
  const key = `${level}:${hybas}`;
  let p = elsewhereCache.get(key);
  if (!p) {
    // 2026-12-24: without the strays and sea fishes the basin's own checklist sets apart
    p = Promise.all([otherShardsFor(props, level), isStandIn(props) ? null : loadSpeciesLite()]).then(([rows, lite]) => sortElsewhere(rows.map((o) => (o.entry
      ? basinElsewhere(o.d, o.entry, level, hybas, 4, doubtfulInBasin(o.entry.species || [], hybas, String(props.pfaf_id || ""), o.entry.countries || {}, String(o.d.id), lite)) : null))));
    elsewhereCache.set(key, p);
  }
  return p;
}

/** 2026-12-13: load the other maps' species for the open basin report's checklist, then draw it again. */
function loadOtherChecklists(r: any): void {
  if (r.others !== undefined || !state.datasets.length) return;
  r.others = null; // loading
  void Promise.all([otherShardsFor(r.props, r.level), loadSpeciesMaps()]).then(([rows, spMaps]) => {
    r.others = rows.filter((o) => o.status === "ok" && o.entry && Array.isArray(o.entry.species) && o.entry.species.length)
      .map((o) => ({ id: String(o.d.id), title: String(o.d.title || o.d.id), species: o.entry.species, years: o.entry.temporal_histogram || {} }));
    r.unread = rows.filter((o) => o.status === "unread").map((o) => String(o.d.title || o.d.id));
    r.spMaps = spMaps;
    if (state.report === r && !getEl("report-drawer")?.classList.contains("hidden")) renderReport();
  });
}

function elsewhereHtml(rows: BasinElsewhere[], others: number, full: boolean): string {
  if (!rows.length) return onOpeningView() ? `<p class="muted-note">No map has records in this basin.</p>` : `<p class="muted-note">None of the other ${others} map${others === 1 ? "" : "s"} has records in this basin.</p>`;
  const can = state.usingMapLibre;
  return `<ul class="elsewhere-list">${rows.map((r) => `<li><a href="${escapeHtml(r.link)}">${escapeHtml(r.title)}</a>:
      ${escapeHtml(r.species.toLocaleString("en-US"))} species, ${escapeHtml(r.records.toLocaleString("en-US"))} records${r.threatened ? `, ${escapeHtml(r.threatened)} threatened` : ""}${r.apart ? ` <span class="muted">(${escapeHtml(r.apart)} uncertain or of the sea left out)</span>` : ""}
      ${r.top.length ? `<div class="muted-note">Most recorded: ${r.top.slice(0, full ? 4 : 3).map((n) => `<em>${escapeHtml(n)}</em>`).join(", ")}</div>` : ""}
      ${can && !state.overlaySel.includes(r.id) && r.id !== state.dataset?.id ? `<button type="button" class="link-btn" data-elsewhere-ov="${escapeHtml(r.id)}">Show its records on this map</button>` : ""}</li>`).join("")}</ul>`;
}

/** Fill a placeholder (``elId``) with the other maps' view of this basin, if the user has not moved on. */
function fillElsewhere(elId: string, props: any, level: string, full: boolean): void {
  const others = state.datasets.filter((d: any) => !state.dataset || d.id !== state.dataset.id).length;
  const el = getEl(elId);
  if (!el || !others) return;
  const hybas = String(props.hybas_id);
  el.setAttribute("data-hybas", hybas);
  const every = onOpeningView(); // no map is open there for the others to be "other" to
  const head = every ? "Each group on its own map" : "In other maps";
  const own = every && state.dataset && state.report && state.report.kind === "basin" && state.report.shard ? state.report.shard : null;
  if (every) el.innerHTML = `<h3>${head}</h3><p class="muted-note">Looking in all ${others + 1} maps…</p>`;
  else el.innerHTML = `<h3>${head}</h3><p class="muted-note">Looking in the other ${others} maps…</p>`;
  void Promise.all([basinElsewhereFor(props, level), own && !isStandIn(props) ? loadSpeciesLite() : null]).then(([found, lite]) => {
    const mine = own ? basinElsewhere(state.dataset as any, own, level, hybas, 4, doubtfulInBasin(own.species || [], hybas, String(props.pfaf_id || ""), own.countries || {}, String(state.dataset!.id), lite)) : null;
    const rows = mine ? sortElsewhere([...found, mine]) : found;
    const now = getEl(elId);
    if (!now || now.getAttribute("data-hybas") !== hybas) return;
    now.innerHTML = `<h3>${head}</h3>${elsewhereHtml(rows, others, full)}`;
    now.querySelectorAll("[data-elsewhere-ov]").forEach((b: any) => b.addEventListener("click", async () => {
      await setOverlay(b.getAttribute("data-elsewhere-ov"), true);
      fillElsewhere(elId, props, level, full);
    }));
  });
}

// --- 2026-12-12: the map picker (search, themes, counts, overlay) -----------------------------------------

const mapManifests = new Map<string, Promise<any>>();

/** A map's live manifest, fetched once (the current map's is already loaded). */
function mapManifest(d: any): Promise<any> {
  if (state.dataset && d.id === state.dataset.id && state.manifest) return Promise.resolve(state.manifest);
  let p = mapManifests.get(d.id);
  if (!p) {
    p = fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, d.manifest_path), 10000).catch(() => null);
    mapManifests.set(d.id, p);
  }
  return p;
}

const picker: any = { stats: new Map<string, any>(), seq: 0, timer: 0 };

function goToMap(id: string): void {
  const url = new URL(window.location.href);
  if (id === "default" && !onOpeningView()) url.searchParams.delete("dataset");
  else url.searchParams.set("dataset", id); // the bare address is that of all fishes: the killifish map is named
  url.searchParams.delete("ov"); // the overlays chosen for the old map
  if (onOpeningView()) for (const k of ["m", "hide", "v", "all"]) url.searchParams.delete(k); // the chosen map shows its records
  window.location.assign(url.toString());
}

/** The map's name and description in the left panel; the opening view shows no single map. */
function mapInWords(): void {
  syncWhichFishes();
  const all = onOpeningView() && !embedMode;
  const btn = getEl("map-picker-btn");
  if (btn) btn.textContent = all ? "All fishes together" : state.dataset ? state.dataset.title : "Choose a map";
  const desc = getEl("dataset-description");
  if (desc) desc.textContent = all ? `Every fish map at once. Choose one of ${state.datasets.length} maps to see its records as dots.` : state.dataset ? state.dataset.description : "";
  titleInWords();
}

let pageTitle = ""; // as index.html has it

/** 2026-12-25: the browser tab says what is open: a report, the species chosen, or the map. */
function titleInWords(): void {
  if (embedMode) return;
  pageTitle ||= document.title;
  const open = !getEl("report-drawer")?.classList.contains("hidden") && state.report ? String(getEl("report-title")?.textContent || "").trim() : "";
  const what = open || (onOpeningView() ? "All fishes together" : state.selection ? String(state.selection.label) : state.dataset ? state.dataset.title : "");
  document.title = what ? `${what} · basinmap.org` : pageTitle;
}

function setupMapPicker(): void {
  const btn: any = getEl("map-picker-btn");
  const panel = getEl("map-picker");
  const q: any = getEl("map-picker-q");
  if (!btn || !panel || !q) return;
  mapInWords();
  btn.setAttribute("title", `${state.datasets.length} maps: click to choose, search or overlay`);
  const open = (on: boolean) => {
    panel.classList.toggle("hidden", !on);
    btn.setAttribute("aria-expanded", on ? "true" : "false");
    if (!on) return;
    renderMapPicker();
    q.focus();
    // Counts arrive as each map's manifest loads.
    for (const d of state.datasets) {
      if (picker.stats.has(d.id)) continue;
      void mapManifest(d).then((m) => {
        picker.stats.set(d.id, mapStats(m));
        if (!panel.classList.contains("hidden")) renderMapPicker();
      });
    }
  };
  btn.addEventListener("click", () => open(panel.classList.contains("hidden")));
  q.addEventListener("input", () => {
    renderMapPicker();
    window.clearTimeout(picker.timer);
    picker.timer = window.setTimeout(() => void renderPickerSpecies(q.value), 250);
  });
  document.addEventListener("keydown", (ev: any) => {
    if (ev.key === "Escape" && !panel.classList.contains("hidden")) {
      open(false);
      btn.focus();
    }
  });
  q.addEventListener("keydown", (ev: any) => {
    if (ev.key === "Enter") {
      const first: any = panel.querySelector("[data-map-go]");
      if (first) goToMap(first.getAttribute("data-map-go"));
    }
  });
  document.addEventListener("click", (ev: any) => {
    if (!panel.classList.contains("hidden") && !panel.contains(ev.target) && ev.target !== btn) open(false);
  });
}

function renderMapPicker(): void {
  const list = getEl("map-picker-list");
  const q: any = getEl("map-picker-q");
  if (!list) return;
  const groups = pickerGroups(state.datasets, q ? q.value : "");
  const current = onOpeningView() ? "" : state.dataset ? state.dataset.id : "default"; // no single map is shown there
  const canOverlay = state.usingMapLibre;
  list.innerHTML = groups.map(([theme, maps]) => `
    <div class="map-pick-group">${theme ? `<div class="map-pick-theme">${escapeHtml(theme)}</div>` : ""}
      <ul>${maps.map((d: any) => {
        const isCur = d.id === current;
        const on = state.overlaySel.includes(d.id);
        const line = statsLine(picker.stats.get(d.id));
        return `<li class="map-pick-item${isCur ? " current" : ""}">
          <button type="button" class="map-pick-go" ${isCur ? "disabled aria-current=\"true\"" : `data-map-go="${escapeHtml(d.id)}"`}>
            <span class="map-pick-title">${isCur ? "✓ " : ""}${escapeHtml(d.title)}</span>
            <span class="map-pick-stats muted">${escapeHtml(line || (picker.stats.has(d.id) ? "" : "…"))}</span>
          </button>
          ${!isCur && canOverlay ? `<label class="map-pick-ov" title="Show its records as rings on the current map">
            <input type="checkbox" data-map-ov="${escapeHtml(d.id)}"${on ? " checked" : ""} /> Overlay</label>` : ""}
        </li>`;
      }).join("")}</ul></div>`).join("") || `<p class="muted-note">No map's name matches. Species below, if any.</p>`;
  list.insertAdjacentHTML("beforeend", `<div class="map-pick-footer"><button type="button" class="link-btn" id="map-pick-all">All maps: counts, DOIs and citations</button></div>`);
  getEl("map-pick-all")?.addEventListener("click", () => {
    getEl("map-picker")?.classList.add("hidden");
    getEl("map-picker-btn")?.setAttribute("aria-expanded", "false");
    openMapsOverview();
  });
  list.querySelectorAll("[data-map-go]").forEach((b: any) => b.addEventListener("click", () => goToMap(b.getAttribute("data-map-go"))));
  list.querySelectorAll("[data-map-ov]").forEach((c: any) => c.addEventListener("change", async () => {
    await setOverlay(c.getAttribute("data-map-ov"), Boolean(c.checked));
    renderMapPicker();
  }));
}

/** "Found in": the maps that have a species, genus or family matching what was typed (3 letters or more). */
async function renderPickerSpecies(text: string): Promise<void> {
  const box = getEl("map-picker-species");
  if (!box) return;
  const query = String(text || "").trim();
  const mine = ++picker.seq;
  if (query.length < 3) {
    box.innerHTML = "";
    return;
  }
  box.innerHTML = `<p class="muted-note">Looking for “${escapeHtml(query)}” in every map…</p>`;
  const groups = await loadOtherIndexes();
  if (mine !== picker.seq) return;
  const ownId = state.dataset ? state.dataset.id : "default";
  const here = searchTaxa(state.taxonEntries, query, PER_MAP).map((h: any) => ({
    datasetId: ownId, datasetTitle: onOpeningView() && state.dataset ? state.dataset.title : "this map", kind: h.kind, label: h.label, detail: "" }));
  const rows = speciesInMaps(rankHits([...here, ...otherHits(groups, searchTaxa, query, PER_MAP, 1200)], query), 6);
  box.innerHTML = rows.length ? `<div class="map-pick-theme">Species, genera and families</div><ul class="map-pick-species">${rows.map((r) => `
    <li><em>${escapeHtml(r.label)}</em> <span class="muted">${escapeHtml(r.kind)}</span>: ${r.maps.map((m) => m.id === ownId
      ? `<button type="button" class="link-btn" data-pick-here="${escapeHtml(r.label)}">${escapeHtml(m.title)}</button>`
      : `<a href="${escapeHtml(otherLink({ datasetId: m.id, datasetTitle: m.title, kind: r.kind, label: r.label, detail: "" }, window.location.href))}">${escapeHtml(m.title)}</a>`).join(" · ")}</li>`).join("")}</ul>`
    : `<p class="muted-note">No map has a species, genus or family called “${escapeHtml(query)}”.</p>`;
  box.querySelectorAll("[data-pick-here]").forEach((b: any) => b.addEventListener("click", () => {
    const label = b.getAttribute("data-pick-here");
    const entry = state.taxonEntries.find((e: any) => e.label === label);
    if (entry) applySelection(entry);
    getEl("map-picker")?.classList.add("hidden");
  }));
}

// --- Stage 16 part 2: search across datasets ------------------------------------------------

let otherIndexes: any[] | null = null;
let otherIndexesLoading: Promise<any[]> | null = null;

/** Species indexes of the other maps in the catalog, loaded once on first use (failures skipped). */
function loadOtherIndexes(): Promise<any[]> {
  if (otherIndexes) return Promise.resolve(otherIndexes);
  if (otherIndexesLoading) return otherIndexesLoading;
  const others = state.datasets.filter((d) => !state.dataset || d.id !== state.dataset.id); // 2026-12-24: every one: a limit of 30 left the salmon map out
  otherIndexesLoading = Promise.all(others.map(async (d) => {
    try {
      const man: any = await mapManifest(d);
      const layers = man && man.layers ? man.layers : {};
      if (!layers.species_index) return null;
      const [index, aliases] = await Promise.all([
        fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, layers.species_index), 15000),
        layers.taxonomy_aliases ? fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, layers.taxonomy_aliases), 15000).catch(() => null) : null,
      ]);
      return { id: d.id, title: d.title, entries: buildTaxonEntries(index, aliases) };
    } catch (_err) {
      return null;
    }
  })).then((list) => (otherIndexes = list.filter(Boolean)));
  return otherIndexesLoading;
}

function initTaxonSearch(): void {
  const input = getEl("taxon-search");
  const list = getEl("taxon-results");
  const row = getEl("taxon-search-row");
  if (!input || !list) return;
  const othersExist = state.datasets.length > 1;
  if (!state.taxonEntries.length && !othersExist) {
    if (row) row.classList.add("hidden");
    return;
  }
  if (row) row.classList.remove("hidden");
  let results: TaxonEntry[] = [];
  let others: any[] = [];
  let waiting = false; // for the other maps' names
  let othersFirst = false; // another map has exactly this name, and this map only names that contain it
  let every = false; // all fishes together: the names of every map in one list, none of them "this map"
  const ownId = () => (state.dataset ? state.dataset.id : "default");
  let active = -1;
  let seq = 0;
  const close = () => {
    list.classList.add("hidden");
    list.innerHTML = "";
    input.setAttribute("aria-expanded", "false");
    active = -1;
  };
  const choose = (i: number) => {
    const own = results[othersFirst ? i - others.length : i];
    const other = others[othersFirst ? i : i - results.length];
    const here = other && other.datasetId === ownId() ? state.taxonEntries.find((e: any) => e.kind === other.kind && e.label === other.label) : null;
    if (own || here) applySelection(own || here || null);
    else if (other) window.location.assign(otherLink(other, window.location.href));
    close();
  };
  const render = () => {
    if (!results.length && !others.length && !waiting) { // 2026-12-31: it closed without a word
      if (input.value.trim().length < 3) { close(); return; }
      list.innerHTML = `<li class="taxon-none" role="presentation">${escapeHtml(nothingFound(input.value))}</li>`;
      list.classList.remove("hidden");
      input.setAttribute("aria-expanded", "true");
      return;
    }
    const here = results
      .map((r, k) => ({ r, i: othersFirst ? others.length + k : k }))
      .map(({ r, i }) => `<li role="option" id="taxon-opt-${i}" aria-selected="${i === active}" data-i="${i}" class="${i === active ? "active" : ""}">
          <span class="kind kind-${r.kind}">${escapeHtml(r.kind)}</span>
          <span class="label">${r.kind === "common" ? escapeHtml(capital(r.label)) : r.kind === "family" ? escapeHtml(r.label) : `<em>${escapeHtml(r.label)}</em>`}</span>
          <span class="detail">${escapeHtml(r.detail)}${envChipsFor(r)}${r.hint ? ` <span class="match-hint">${escapeHtml(r.hint)}</span>` : ""}</span></li>`)
      .join("");
    const there = others.length ? (every ? "" : `<li class="other-maps-head" role="presentation">In other maps</li>`) + others
      .map((h: any, j: number) => {
        const i = othersFirst ? j : results.length + j;
        return `<li role="option" id="taxon-opt-${i}" aria-selected="${i === active}" data-i="${i}" class="other-map${i === active ? " active" : ""}">
          <span class="kind kind-${escapeHtml(h.kind)}">${escapeHtml(h.kind)}</span>
          <span class="label">${h.kind === "common" ? escapeHtml(capital(h.label)) : h.kind === "family" ? escapeHtml(h.label) : `<em>${escapeHtml(h.label)}</em>`}</span>
          <span class="detail">Open in <strong>${escapeHtml(h.datasetTitle)}</strong> · ${escapeHtml(h.detail)}${h.hint ? ` <span class="match-hint">${escapeHtml(h.hint)}</span>` : ""}</span></li>`;
      }).join("") : "";
    list.innerHTML = (waiting ? `<li class="other-maps-head" role="presentation">Looking in ${every ? "all" : "the other"} maps…</li>` : "") + (othersFirst ? `${there}${here ? `<li class="other-maps-head" role="presentation">On this map</li>${here}` : ""}` : here + there);
    list.classList.remove("hidden");
    input.setAttribute("aria-expanded", "true");
    list.querySelectorAll("li[data-i]").forEach((li: any) => {
      li.addEventListener("mousedown", (ev: any) => {
        ev.preventDefault();
        choose(Number(li.getAttribute("data-i")));
      });
    });
  };
  input.addEventListener("input", () => {
    const q = input.value;
    const mine = ++seq;
    every = onOpeningView() && state.datasets.length > 1;
    results = every ? [] : searchTaxa(state.taxonEntries, q, 12);
    others = [];
    othersFirst = false;
    active = results.length ? 0 : -1;
    waiting = shouldSearchOthers(q, results.length, state.datasets.length - 1);
    render();
    if (!q.trim() && state.selection) applySelection(null);
    if (shouldSearchOthers(q, results.length, state.datasets.length - 1)) {
      void loadOtherIndexes().then((groups) => {
        if (mine !== seq) return; // typed on meanwhile
        waiting = false;
        if (every) {
          const all = [{ id: ownId(), title: String(state.dataset?.title || ""), entries: state.taxonEntries }, ...groups];
          const seen = new Set<string>(); // a name on two maps once, on the first: the watch list repeats other maps' species
          others = withGuesses(rankHits(otherHits(all, searchTaxa, q, PER_MAP, 1200), q), all, q)
            .filter((h) => !seen.has(`${h.kind}|${h.label}`) && Boolean(seen.add(`${h.kind}|${h.label}`))).slice(0, 12);
          active = others.length ? 0 : -1;
          render();
          return;
        }
        others = rankHits(otherHits(groups, searchTaxa, q, PER_MAP, 1200), q).slice(0, 6);
        if ([...results, ...others].every((h: any) => h.hint)) { // 2026-12-26: "Radaella kunzi" (oldpairs.ts)
          const mine = guessSpecies(state.taxonEntries, q).map((x) => ({ ...x.entry, hint: x.why }));
          results = [...mine, ...results.filter((r: any) => !mine.some((m) => m.label === r.label))];
          if (!mine.length) others = withGuesses(others, groups, q).slice(0, 6);
        }
        const starts = (x: any) => String(x.label).toLowerCase().startsWith(q.trim().toLowerCase());
        if (active <= 0) othersFirst = others.some(starts) && !results.some(starts);
        if (active < 0 && others.length) active = 0;
        render();
      });
    }
  });
  input.addEventListener("keydown", (ev: any) => {
    const n = results.length + others.length;
    if (ev.key === "ArrowDown" && n) {
      active = (active + 1) % n;
      render();
      ev.preventDefault();
    } else if (ev.key === "ArrowUp" && n) {
      active = (active - 1 + n) % n;
      render();
      ev.preventDefault();
    } else if (ev.key === "Enter" && active >= 0) {
      choose(active);
      ev.preventDefault();
    } else if (ev.key === "Escape") {
      close();
    }
  });
  input.addEventListener("blur", () => setTimeout(close, 120));
}

async function loadTaxonomy(manifest: ReleaseManifest): Promise<void> {
  const layers: any = manifest.layers;
  state.useSpeciesKey = Array.isArray(layers.occurrence_point_fields) && layers.occurrence_point_fields.includes("speciesKey");
  state.griis = null;
  if (layers.griis && layers.griis.path) {
    fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, layers.griis.path), 15000)
      .then((doc: any) => {
        state.griis = doc && doc.species ? doc : null;
        // A species opened from a link is drawn before this file arrives: draw its card again.
        if (state.griis && state.selection) renderSpeciesKey();
      })
      .catch(() => { state.griis = null; });
  }
  state.sensitive = null;
  sensitiveReady = Promise.resolve();
  updateLocalitySearchVisibility();
  if (layers.sensitive && layers.sensitive.path) {
    sensitiveReady = fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, layers.sensitive.path), 15000)
      .then((doc: any) => {
        state.sensitive = doc && doc.species ? doc : null;
        if (state.sensitive && state.selection) renderSpeciesKey();
        localitiesEntriesChanged();
      })
      .catch(() => { state.sensitive = null; });
  }
  if (!layers.species_index) return;
  const [index, aliases] = await Promise.all([
    fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, layers.species_index), 15000).catch(() => null),
    layers.taxonomy_aliases
      ? fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, layers.taxonomy_aliases), 15000).catch(() => null)
      : Promise.resolve(null),
  ]);
  void guessedPlaces().then((g) => { if (g) updateChoropleth(); }); // its colors without records known only by country
  if (!index) return;
  fillFamilies(index); // 2026-12-31: "Cottidae" on the sculpin map
  state.speciesRows = Array.isArray(index.species) ? rowsWithout(index.species, ...thisRelease(), await guessedPlaces()) : [];
  namesRanked = index.vernacular_order === "ranked";
  indexTaxo = { root: index.taxon && typeof index.taxon === "object" ? index.taxon : null, lineage: index.lineage && typeof index.lineage === "object" ? index.lineage : null };
  void fetchJsonWithTimeout("/family-orders.json", 15000).then((doc: any) => { familyOrders = doc || {}; if (state.selection) renderSpeciesKey(); }).catch(() => undefined);
  state.keyType = index.key_type === "col" ? "col" : "gbif_backbone";
  state.speciesGroup = indexGroup(index);
  state.rowByKey = new Map<string, any>(state.speciesRows.map((r: any) => [String(r.key), r]));
  state.synonyms = synonymsByKey(aliases, index);
  state.taxonEntries = buildTaxonEntries(index, aliases);
  // 2026-12-26: a line typed before this map's names were here is looked up again; it had found nothing on this map
  const typedAt: any = getEl("gsearch-q");
  if (typedAt && document.activeElement === typedAt && String(typedAt.value || "").trim()) typedAt.dispatchEvent(new Event("input"));
  localitiesEntriesChanged(); // Stage 17: match the user's species names against the new list
  setupDotGroups();
  updateLocalitySearchVisibility();
}

// --- Stage 14 part 3: new-record alerts ------------------------------------------------------

let alertsDoc: any = null;

function renderAlertsCard(manifest: any): void {
  const card = getEl("alerts-card");
  const summary = getEl("alerts-summary");
  const body = getEl("alerts-body");
  const layer = manifest && manifest.layers ? manifest.layers.alerts : null;
  alertsDoc = null;
  if (!card || !summary || !body || !layer) {
    card?.classList.add("hidden");
    return;
  }
  card.classList.remove("hidden");
  summary.textContent = alertsSummary(layer);
  const feed = state.dataset && state.dataset.id !== "default" ? "" : resolveDataUrl(state.publicDataUrl, "/releases/alerts.atom");
  const links = [
    layer.alerts ? `<button id="alerts-show" class="btn btn-small" type="button">Show the list</button>` : "",
    layer.csv ? `<a href="${escapeHtml(resolveDataUrl(state.publicDataUrl, layer.csv))}" download>CSV</a>` : "",
    layer.json ? `<a href="${escapeHtml(resolveDataUrl(state.publicDataUrl, layer.json))}" target="_blank" rel="noopener">JSON</a>` : "",
    feed ? `<a href="${escapeHtml(feed)}" target="_blank" rel="noopener" title="Atom feed: follow it in a feed reader">Feed</a>` : "",
  ].filter(Boolean);
  body.innerHTML = `<div class="btn-row alerts-links">${links.join(" ")}</div><div id="alerts-list"></div>
    <p class="muted-note">${escapeHtml(ALERTS_ABOUT)}</p>`;
  if (feed && !document.querySelector('link[rel="alternate"][type="application/atom+xml"]')) {
    const l = document.createElement("link");
    l.rel = "alternate"; l.type = "application/atom+xml"; l.title = "basinmap.org new records"; l.href = feed;
    document.head.appendChild(l);
  }
  getEl("alerts-show")?.addEventListener("click", () => void showAlertsList(layer));
}

async function showAlertsList(layer: any): Promise<void> {
  const list = getEl("alerts-list");
  if (!list) return;
  if (!alertsDoc) {
    list.innerHTML = `<p class="muted-note">Loading…</p>`;
    try {
      alertsDoc = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, layer.json), 20000);
    } catch (err: any) {
      list.innerHTML = `<p class="muted-note">Could not load the list: ${escapeHtml(err?.message || err)}</p>`;
      return;
    }
  }
  list.innerHTML = `<div class="alerts-filters">
      <select id="alerts-kind" aria-label="Which new records">
        <option value="all">All new records</option><option value="intro">Possible introductions</option><option value="dataset">New to the dataset</option>
      </select>
      <input id="alerts-q" type="search" placeholder="Filter by name or basin" aria-label="Filter new records" />
    </div><ul class="alerts-list" id="alerts-items"></ul>`;
  const draw = () => {
    const kind = String((getEl("alerts-kind") as any)?.value || "all");
    const q = String((getEl("alerts-q") as any)?.value || "");
    const rows = filterAlerts(alertsDoc.alerts || [], kind, q);
    const items = getEl("alerts-items");
    if (!items) return;
    items.innerHTML = rows.slice(0, 100).map((a: any) => alertRowHtml(a, escapeHtml, location.origin)).join("") +
      (rows.length > 100 ? `<li class="muted-note">…and ${rows.length - 100} more in the CSV.</li>` : "") +
      (!rows.length ? `<li class="muted-note">None.</li>` : "");
  };
  getEl("alerts-kind")?.addEventListener("change", draw);
  getEl("alerts-q")?.addEventListener("input", draw);
  draw();
}

function renderDatasetSelector(): void {
  const row = getEl("dataset-row");
  const select = getEl("select-dataset");
  if (!row || !select) return;
  if (state.datasets.length < 2) {
    row.classList.add("hidden");
    return;
  }
  row.classList.remove("hidden");
  const opt = (d: DatasetEntry) => `<option value="${escapeHtml(d.id)}"${state.dataset && d.id === state.dataset.id ? " selected" : ""}>${escapeHtml(d.title)}</option>`;
  const groups = groupDatasets(state.datasets);
  // Stage 16: group by theme once more than one theme exists; one flat list otherwise.
  select.innerHTML = groups.filter(([t]) => t).length > 1
    ? groups.map(([t, list]) => (t ? `<optgroup label="${escapeHtml(t)}">${list.map(opt).join("")}</optgroup>` : list.map(opt).join(""))).join("")
    : state.datasets.map(opt).join("");
  setupMapPicker(); // 2026-12-12: the searchable picker replaces the drop-down (kept hidden for older code paths)
  renderOverlayPicker();
  select.addEventListener("change", () => {
    goToMap(select.value);
  });
}

// --- Stage 19 part 4: guided tour ----------------------------------------------------------------------

const tour: any = { steps: [], i: 0, ring: null, pop: null, onKey: null, onMove: null, started: false };

function tourSeen(): boolean {
  try {
    return window.localStorage.getItem(TOUR_SEEN_KEY) === "1";
  } catch (_err) {
    return false;
  }
}

function markTourSeen(): void {
  try {
    window.localStorage.setItem(TOUR_SEEN_KEY, "1");
  } catch (_err) {
    // Storage unavailable: the offer may come back next visit.
  }
}

function tourTargetVisible(selector: string): boolean {
  const el: any = document.querySelector(selector);
  if (!el || el.closest(".hidden")) return false;
  if (el.closest(".sidebar") && getEl("btn-go-layers")?.getClientRects().length) return false; // phones: the panel is closed
  const fold = el.closest("details:not([open])"); // the step opens it
  return (fold || el).getClientRects().length > 0;
}

const WELCOME_AT_KEY = "bm.welcomeAt";

/** 2026-12-23: the address this map last wrote while the note was open. Reloading it, as phones do by themselves, is
 *  still a first visit; any other address with a view is somebody's link. */
function welcomeAddress(): string {
  try { return window.localStorage.getItem(WELCOME_AT_KEY) || ""; } catch (_err) { return ""; }
}

function keepWelcomeAddress(): void {
  if (!getEl("tour-offer")) return;
  try { window.localStorage.setItem(WELCOME_AT_KEY, window.location.search); } catch (_err) { /* private mode */ }
}

/** 2026-12-22: the welcome note is done with: closed, or the visitor has started using the map. */
function closeWelcome(): void {
  const box = getEl("tour-offer");
  if (!box) return;
  box.remove();
  markTourSeen();
}

// --- 2026-12-24: the opening question ----------------------------------------------------------------------------

/** The bare address opens with "What lives in your river?" over the map. Any link with something in it (a species, a
 *  view, ?map=1) goes straight to the map, and so does the rest of a visit once the question was closed. */
function asksFirst(search: string, hash: string): boolean {
  if (embedMode || window.parent !== window || search.replace(/^\?/, "") || hash.replace(/^#/, "")) return false;
  try { return window.sessionStorage.getItem(ASKED_KEY) !== "1"; } catch (_err) { return true; }
}

let askedFrom: HTMLElement | null = null; // the button that opened the question, for the keyboard

function closeQuestion(): void {
  document.documentElement.classList.remove("asking");
  const box = getEl("river-ask");
  const back = box?.contains(document.activeElement) ? askedFrom || (document.querySelector("#map canvas, .maplibregl-canvas") as HTMLElement | null) : null;
  box?.remove();
  askedFrom = null;
  if (back?.isConnected) back.focus({ preventScroll: true });
  try { window.sessionStorage.setItem(ASKED_KEY, "1"); } catch (_err) { /* asked again next time */ }
}

function askRiver(): void {
  const drawn = getEl("river-ask"); // by front.ts, before this code was here
  if (drawn && drawn.dataset.ready) return;
  const rivers = followedRivers();
  const mine = rivers.length ? `<p class="ask-mine"><a href="/river">Your ${rivers.length === 1 ? `river, ${escapeHtml(rivers[0].name)}` : `${rivers.length} rivers`}: see what is new</a></p>` : "";
  if (!drawn && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) askedFrom = document.activeElement;
  const box = drawn || questionBox(mine);
  const row = getEl("ask-mine-row");
  if (drawn && row) row.innerHTML = mine;
  box.dataset.ready = "1";
  document.documentElement.classList.remove("asking"); // the map shows through
  const usNames = async () => { // the list of maps says whether there are US watershed names: it is on its way
    for (let i = 0; i < 40 && !hucShared && !state.manifest; i++) await new Promise((done) => setTimeout(done, 100));
    await loadHucNames("06").catch(() => undefined);
  };
  let townsLoad: Promise<any> | null = null;
  bindAsk(box, { rivers: loadWholeRivers, towns: () => (townsLoad ??= fetchJsonWithTimeout("/river-towns.json", 15000).catch(() => { townsLoad = null; return null; })), names: () => Promise.all([loadSearchNames(), usNames()]).then(() => basinNames), country: (cc) => countryName(cc, navigator.language || "en"),
    lakes: () => fetchJsonWithTimeout("/lakes.json", 15000), open: (hit) => window.location.assign(window.name === "story-maker-map" ? `/?river=${encodeURIComponent(hit.id)}` : pageOfHit(hit)), onMap: (hit) => window.location.assign(`/?river=${encodeURIComponent(hit.id)}`), nearMe: () => { closeQuestion(); exploreArea(); },
    filtered: async (q) => { // 2026-12-25: "cichlids in Mexico", asked here too
      for (let i = 0; i < 80 && !mapsKnown; i++) await new Promise((done) => setTimeout(done, 100));
      return findFiltered(q, await filteredSources());
    }, line: (q) => mayBeFiltered(q, (cc) => countryName(cc, navigator.language || "en")),
    taxa: async (q) => {
      for (let i = 0; i < 80 && !mapsKnown; i++) await new Promise((done) => setTimeout(done, 100));
      return askTaxa(q, { ...(await filteredSources()), genera: await genusNames() });
    }, about: codeNote, openMap: (act) => { closeQuestion(); markTourSeen(); if (act.type === "filtered") openFiltered(act); else window.location.assign(act.url); } });
  for (const id of ["ask-map", "ask-close"]) getEl(id)?.addEventListener("click", () => { closeQuestion(); markTourSeen(); });
  getEl("ask-tools")?.addEventListener("click", () => openTools());
  getEl("ask-tour")?.addEventListener("click", () => { closeQuestion(); startTour(); });
  const onEscape = (e: KeyboardEvent) => { // wherever the focus is
    if (!box.isConnected) document.removeEventListener("keydown", onEscape);
    else if (e.key === "Escape" && !e.defaultPrevented) { closeQuestion(); document.removeEventListener("keydown", onEscape); }
  };
  document.addEventListener("keydown", onEscape);
  const typed: any = getEl("ask-input");
  if (drawn && typed && typed.value) typed.dispatchEvent(new Event("input"));
  if (box.dataset.want) { // pressed before this code was here
    const note = getEl("ask-note");
    if (note) note.textContent = "";
    getEl(box.dataset.want)?.click();
  }
}

// --- 2026-12-24: the Tools menu (tools.ts) ------------------------------------------------------------------------

let toolMemory: string | null = null; // where the browser gives no storage
let toolGuideTimer: any = null;

function toolStore(value?: string | null): string | null {
  if (value !== undefined) {
    toolMemory = value;
    try { if (value === null) window.sessionStorage.removeItem(TOOL_KEY); else window.sessionStorage.setItem(TOOL_KEY, value); } catch (_err) { /* private mode */ }
  }
  try { return window.sessionStorage.getItem(TOOL_KEY) ?? toolMemory; } catch (_err) { return toolMemory; }
}

/** What to do next, over the map, until it is done or closed. */
function toolGuide(html: string, ms = 0): void {
  const el = getEl("tool-guide");
  if (!el) return;
  clearTimeout(toolGuideTimer);
  el.classList.toggle("hidden", !html);
  el.innerHTML = html ? `<span>${html}</span><button type="button" class="tool-guide-close" aria-label="Close this tip">✕</button>` : "";
  el.querySelector(".tool-guide-close")?.addEventListener("click", () => { toolStore(null); toolGuide(""); });
  if (html && ms) toolGuideTimer = setTimeout(() => toolGuide(""), ms);
}

/** The open map's group in a sentence: "killifishes". */
const groupInWords = () => (state.dataset ? shortTitle(state.dataset.title).toLowerCase() : "this map's species");

/** After "See it on the map" on a river page: the page is about every group, the dots are one map's. */
function sayWhichDots(): void {
  if (!state.dataset || !state.showOccurrences || waitingTool(toolStore(), Date.now())) return;
  toolGuide(`The dots are records of one group: <strong>${escapeHtml(groupInWords())}</strong>. For another, choose its map under “${window.innerWidth <= 700 ? "Layers" : "Map"}”.`, 15000);
}

/** Show a card of the panels and mark it for a moment. */
function showCard(id: string, side: "left" | "right"): void {
  const layers: any = getEl("btn-go-layers");
  if (side === "left" && layers && layers.getClientRects().length) layers.click(); // phones: the panel slides over the map
  else revealPanel(side);
  if (side === "right") raiseDetails();
  let moved = false; // the reader scrolls: leave it
  const stop = () => { moved = true; };
  for (const ev of ["wheel", "touchmove", "keydown", "pointerdown"]) document.addEventListener(ev, stop, { once: true, passive: true });
  const show = () => {
    const el = getEl(id);
    if (!el || moved) return;
    openFolds(el);
    if (el instanceof HTMLDetailsElement) el.open = true;
    const head = side === "right" && document.body.classList.contains("sheet") ? document.querySelector(".inspector .sheet-head") : null;
    scrollWithin(el, head ? head.getBoundingClientRect().height + 6 : 6);
    el.classList.add("tool-shown");
  };
  for (const ms of [400, 1500, 3000, 5000]) setTimeout(show, ms); // photos above it arrive meanwhile
  setTimeout(() => {
    getEl(id)?.classList.remove("tool-shown");
    for (const ev of ["wheel", "touchmove", "keydown", "pointerdown"]) document.removeEventListener(ev, stop);
  }, 6000);
}

function toolAvailable(id: ToolId): boolean {
  const shown = (card: string) => Boolean(getEl(card)) && !getEl(card)!.classList.contains("hidden");
  const option = (select: string, value: string) => Array.from((getEl(select) as any)?.options || []).some((o: any) => o.value === value);
  if (id === "countries") return shown("country-card");
  if (id === "new") return shown("alerts-card");
  if (id === "gaps") return option("select-metric", "sparse_records") && Boolean(state.manifest && (state.manifest.layers as any).species_basins);
  if (id === "satellite") return option("select-basemap", "gibs");
  if (id === "together") return state.datasets.length > 1;
  if (id === "story" || id === "habitat" || id === "compare" || id === "bag" || id === "collectors" || id === "names" || id === "genus") return window.parent === window; // not inside the story maker
  return true;
}

function chooseOption(select: string, value: string): void {
  const el: any = getEl(select);
  if (!el || el.value === value) return;
  el.value = value;
  el.dispatchEvent(new Event("change"));
}

/** Take the next step of a tool that waits for a species or a basin. */
function toolNext(kind: "screen" | "basins" | "with"): void {
  if (embedMode || waitingTool(toolStore(), Date.now()) !== kind) return;
  const rows = selectedRows();
  const basin = currentSnapshot();
  const next = toolStep(kind, { species: rows.length === 1 ? String(rows[0].name) : "", selected: rows.length, pinned: state.pinned ? state.pinned.name : "", basin: basin ? basin.id : "",
    sameBasin: Boolean(basin && state.pinned && basin.id === state.pinned.id) });
  if (next.step === "pin") { togglePin(); toolNext(kind); return; }
  if (next.step === "ready") {
    toolStore(null);
    toolGuide(next.say ? escapeHtml(next.say) : "", 14000);
    if (kind === "screen") showCard("spread-box", "right");
    else if (kind === "with") {
      openSpeciesReport(rows[0]);
      showReportPart("sr-with");
    } else {
      openBasinReport();
      setTimeout(() => {
        const h = Array.from(document.querySelectorAll("#report-body h3")).find((x) => /^Compared with /.test(x.textContent || ""));
        if (h) scrollWithin(h as HTMLElement);
      }, 500);
    }
    return;
  }
  toolGuide(`${escapeHtml(next.say)}${next.step === "species" ? ` Or try the ${kind === "screen" ? `<a href="${SCREEN_EXAMPLE.href}">${SCREEN_EXAMPLE.name}</a>`
    : `<a href="/?dataset=${SPECIES_EXAMPLE.dataset}&report=species&species=${SPECIES_EXAMPLE.key}&part=${kind}">${SPECIES_EXAMPLE.name}</a>`}.` : ""}${next.step === "second" ? ` <button type="button" class="link-btn" id="tool-restart">Choose another first basin</button>` : ""}`);
  getEl("tool-restart")?.addEventListener("click", () => {
    togglePin(true);
    toolGuide("Click the first river basin on the map.");
  });
  if (next.step === "species") focusSearch();
}

async function runTool(id: ToolId): Promise<void> {
  closeQuestion();
  closeWelcome();
  toolStore(null);
  toolGuide("");
  if (id === "screen" || id === "basins" || id === "with") {
    if (id === "basins") closeReportDrawer(); // the map has to be free to click on
    toolStore(waitingText(id, Date.now()));
    toolNext(id);
  } else if (id === "list") openChecklist();
  else if (id === "habitat") { // 2026-12-26: a page of its own, with the species chosen here
    const rows = selectedRows();
    window.location.href = rows.length === 1 ? habitatPageUrl(rows[0].key) : "/habitat";
  } else if (id === "compare") {
    const rows = selectedRows();
    window.location.href = rows.length && rows.length <= MOST ? comparePageUrl(rows.map((x: any) => x.key)) : "/compare";
  } else if (id === "bag") window.location.href = "/bag";
  else if (id === "collectors") window.location.href = "/collector";
  else if (id === "names") window.location.href = "/killi-names";
  else if (id === "genus") window.location.href = "/genus";
  else if (id === "story") { // 2026-12-25: the maker opens on this view
    const now = storyView();
    window.location.href = `/story-maker${now ? `#view=${encodeURIComponent(now.view)}` : ""}`;
  }
  else if (id === "points" || id === "digitise") {
    if (getEl("loc-drawer")?.classList.contains("hidden")) getEl("btn-localities")?.click();
    if (id === "digitise") getEl("loc-figure")?.click();
  } else if ((id === "new" || id === "gaps") && onOpeningView() && state.datasets.length > 1) { // it goes on when a map is chosen
    toolStore(waitingText(id, Date.now()));
    toolGuide("This looks at one group of fishes at a time. Choose its map first.");
    openMapPicker();
  } else if (id === "countries") {
    const several: any = getEl("country-multi");
    if (several && !several.checked) several.click();
    showCard("fold-country", "left");
    toolGuide(onOpeningView() ? "Tick the countries, then “See their fishes” shows every fish recorded in them. To see which species they share, choose the map of one group first." : `The country lists are those of one map: <strong>${escapeHtml(groupInWords())}</strong>. For another group, choose its map under “Map” first.`, 15000);
  } else if (id === "new") showCard("fold-alerts", "left");
  else if (id === "together") showCard("overlay-row", "left");
  else if (id === "satellite") {
    chooseOption("select-basemap", "gibs");
    showCard("imagery-row", "left");
  } else if (id === "gaps") {
    chooseOption("select-metric", "sparse_records");
    await openGapList();
  }
}

const PAGE_SEARCH = typeof window !== "undefined" ? window.location.search : ""; // as opened: the address follows the map later
let menuAsked = false; // ?tool=menu: opened once the map says which tools it can offer

const openTools = (): void => showTools(toolAvailable);

function bindTools(): void {
  const dialog: any = getEl("tools-dialog");
  if (!dialog || embedMode) return;
  dialog.dataset.ready = "1"; // front.ts leaves it to this code from here on
  for (const id of ["btn-tools", "btn-tools-phone"]) getEl(id)?.addEventListener("click", openTools);
  getEl("tools-close")?.addEventListener("click", () => dialog.close());
  dialog.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Escape") e.stopPropagation(); }); // closes the menu alone
  dialog.addEventListener("click", (e: any) => {
    const card = e.target.closest("[data-tool]");
    if (card) {
      dialog.close();
      if (state.viewReady) void runTool(card.dataset.tool);
      else { toolStore(waitingText(card.dataset.tool as ToolId, Date.now())); if (getEl("river-ask")) closeQuestion(); mapNote("One moment: the map is loading.", 4000); } // opened when it is ready
    } else if (e.target === dialog) dialog.close(); // beside it
  });
  const shown = overlayExampleOf(window.location.search);
  if (shown) toolGuide(`<strong>${escapeHtml(shown.name)}.</strong> ${escapeHtml(shown.why)}${shown.maps.length > 1 ? " Dots: this map. Rings: the maps laid over it." : ""}`);
  const asked = toolOfAddress(window.location.search);
  const menu = asksForMenu(window.location.search);
  if (!asked && !menu) return;
  if (asked) toolStore(waitingText(asked, Date.now())); // opened when the map is ready
  else menuAsked = true;
  const p = new URLSearchParams(window.location.search);
  p.delete("tool");
  try { window.history.replaceState(window.history.state, "", `${window.location.pathname}?${p.toString() || "map=1"}${window.location.hash}`); } catch (_err) { /* stays */ }
}

/** On a first visit: what the map shows, and three ways to start (2026-12-22; before, only the tour was offered). Never
 *  in an embedded map. */
function offerTour(openedSearch: string): void {
  // The address as the page was opened: the URL sync adds the camera (v=) moments later.
  if (window.name === "story-maker-map") return; // 2026-12-25: the map of the story maker, which says what to do itself
  if (embedMode || tour.started || askedNow || !shouldOfferTour(openedSearch, tourSeen(), welcomeAddress())) return;
  const viewport = document.querySelector(".map-viewport");
  if (!viewport || getEl("tour-offer") || getEl("link-note")) return;
  const box = document.createElement("div");
  box.id = "tour-offer";
  box.className = "tour-offer";
  box.setAttribute("role", "region");
  box.setAttribute("aria-label", "Welcome");
  const [lead, text] = onOpeningView() ? WELCOME_FISHES : [welcomeLead(state.dataset ? state.dataset.id : "default", state.dataset ? state.dataset.title : ""), WELCOME_TEXT];
  box.innerHTML = `<p class="welcome-text"><strong>${escapeHtml(lead)}</strong> ${escapeHtml(text)}</p>
    <div class="welcome-btns">
      ${onOpeningView() ? `<button id="welcome-river" class="btn btn-small btn-primary" type="button">Find a river</button>` : `<button id="welcome-find" class="btn btn-small btn-primary" type="button">Find a species</button>`}
      ${state.datasets.length > 1 ? `<button id="welcome-maps" class="btn btn-small" type="button">${escapeHtml(mapsButtonText(state.datasets.length))}</button>` : ""}
      <button id="tour-offer-start" class="btn btn-small" type="button">Take the tour</button>
    </div>
    <button id="tour-offer-no" class="welcome-close" type="button" aria-label="Close this note">✕</button>`;
  viewport.appendChild(box);
  keepWelcomeAddress();
  getEl("tour-offer-start")?.addEventListener("click", () => {
    box.remove();
    startTour();
  });
  getEl("tour-offer-no")?.addEventListener("click", closeWelcome);
  // After this click has finished: both the search results and the map picker close on a click outside them.
  getEl("welcome-river")?.addEventListener("click", () => { closeWelcome(); askRiver(); });
  getEl("welcome-find")?.addEventListener("click", () => {
    closeWelcome();
    focusSearch();
  });
  getEl("welcome-maps")?.addEventListener("click", () => {
    closeWelcome();
    openMapPicker();
  });
}

function startTour(): void {
  tour.back = onOpeningView();
  leaveOpeningView(); // its steps speak of the dots
  tour.started = true; // no first-visit offer once a tour has begun in this page
  getEl("tour-offer")?.remove();
  endTour(false);
  if (!embedMode) revealPanel("right"); // 2026-12-22: closed until needed; a step points at it
  tour.steps = activeSteps(TOUR_STEPS, tourTargetVisible);
  if (!tour.steps.length) return;
  tour.i = 0;
  tour.ring = document.createElement("div");
  tour.ring.className = "tour-ring";
  tour.ring.setAttribute("aria-hidden", "true");
  tour.pop = document.createElement("div");
  tour.pop.className = "tour-pop";
  tour.pop.setAttribute("role", "dialog");
  tour.pop.setAttribute("aria-modal", "false");
  tour.pop.setAttribute("aria-labelledby", "tour-title");
  document.body.appendChild(tour.ring);
  document.body.appendChild(tour.pop);
  tour.onKey = (e: any) => {
    if (e.key === "Escape") endTour(true);
    else if (e.key === "ArrowRight") showTourStep(tour.i + 1);
    else if (e.key === "ArrowLeft") showTourStep(tour.i - 1);
  };
  tour.onMove = () => placeTour();
  document.addEventListener("keydown", tour.onKey);
  window.addEventListener("resize", tour.onMove);
  document.addEventListener("scroll", tour.onMove, true);
  showTourStep(0);
}

function showTourStep(i: number): void {
  if (!tour.pop) return;
  if (i >= tour.steps.length) {
    endTour(true);
    return;
  }
  tour.i = Math.max(0, i);
  const step = tour.steps[tour.i];
  const n = tour.steps.length;
  tour.pop.innerHTML = `<div class="tour-count">${tour.i + 1} of ${n}</div>
    <h2 id="tour-title">${escapeHtml(step.title)}</h2>
    <p>${escapeHtml(step.text)}${tour.i === 0 && tour.back ? ` For the tour the map shows ${escapeHtml(state.dataset ? state.dataset.title.replace(/ \([^)]*\)|:.*$/g, "") : "one group")} only. All fishes come back when it ends.` : ""}</p>
    <div class="btn-row">
      ${tour.i > 0 ? '<button type="button" class="btn btn-small btn-ghost" data-tour="back">Back</button>' : ""}
      <button type="button" class="btn btn-small btn-primary" data-tour="next">${tour.i + 1 === n ? "Done" : "Next"}</button>
      <button type="button" class="btn btn-small btn-ghost tour-close" data-tour="close" aria-label="Close the tour">Close</button>
    </div>`;
  tour.pop.querySelectorAll("[data-tour]").forEach((b: any) => b.addEventListener("click", () => {
    const what = b.getAttribute("data-tour");
    if (what === "next") showTourStep(tour.i + 1);
    else if (what === "back") showTourStep(tour.i - 1);
    else endTour(true);
  }));
  const el: any = document.querySelector(step.target);
  openFolds(el);
  // On a phone the popover is a sheet at the bottom: bring the target to the middle so it stays visible.
  if (el && el.scrollIntoView) el.scrollIntoView({ block: window.innerWidth < 560 ? "center" : "nearest", inline: "nearest" });
  placeTour();
  const next = tour.pop.querySelector('[data-tour="next"]');
  if (next) next.focus();
}

function placeTour(): void {
  if (!tour.pop || !tour.ring) return;
  const step = tour.steps[tour.i];
  const el: any = step ? document.querySelector(step.target) : null;
  if (!el) return;
  const r = el.getBoundingClientRect();
  const pad = 4;
  // A large target (the map) gets its ring inside the screen.
  const box = { left: Math.max(2, r.left - pad), top: Math.max(2, r.top - pad), width: 0, height: 0 };
  box.width = Math.min(window.innerWidth - 2, r.right + pad) - box.left;
  box.height = Math.min(window.innerHeight - 2, r.bottom + pad) - box.top;
  Object.assign(tour.ring.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  const big = box.width > window.innerWidth * 0.5 && box.height > window.innerHeight * 0.5;
  const target = big ? { left: box.left + box.width / 2 - 1, top: box.top + 24, width: 2, height: 2 } : box;
  let p = placePopover(target, { width: tour.pop.offsetWidth, height: tour.pop.offsetHeight }, { width: window.innerWidth, height: window.innerHeight });
  // 2026-12-31: over the map itself, not over the search bar above it
  if (big && p.side !== "sheet") p = { ...p, left: box.left + (box.width - tour.pop.offsetWidth) / 2, top: Math.max(p.top, Math.min(box.top + 16, window.innerHeight - tour.pop.offsetHeight - 8)) };
  Object.assign(tour.pop.style, { left: `${Math.round(p.left)}px`, top: `${Math.round(p.top)}px` });
  tour.pop.setAttribute("data-side", big ? "over" : p.side);
}

function endTour(seen: boolean): void {
  if (tour.onKey) document.removeEventListener("keydown", tour.onKey);
  if (tour.onMove) {
    window.removeEventListener("resize", tour.onMove);
    document.removeEventListener("scroll", tour.onMove, true);
  }
  tour.ring?.remove();
  tour.pop?.remove();
  tour.ring = null;
  tour.pop = null;
  tour.onKey = null;
  tour.onMove = null;
  if (seen && tour.back) { tour.back = false; toOpeningView(); }
  if (seen) {
    markTourSeen();
    (getEl("btn-tools")?.getClientRects().length ? getEl("btn-tools") : getEl("btn-tools-phone"))?.focus();
  }
}

/** Stage 19 part 2: featured views, one click each (open on a first visit and on the view itself). */
function renderFeatured(): void {
  const card = getEl("featured-card");
  const list = getEl("featured-list");
  if (!card || !list) return;
  const ids = state.datasets.map((d) => d.id);
  const views = availableFeatured(ids);
  if (!views.length) {
    card.classList.add("hidden");
    return;
  }
  const titleOf = (id: string) => (state.datasets.find((d) => d.id === id) || { title: "" }).title;
  const current = currentFeatured(window.location.search, views);
  list.innerHTML = views.map((f) => `<li><a class="featured-link${f.id === current ? " current" : ""}" href="?${escapeHtml(featuredQuery(f))}"${f.id === current ? ' aria-current="page"' : ""}>
      <strong>${escapeHtml(f.title)}</strong><span>${escapeHtml(f.caption)}</span>${titleOf(f.dataset) ? `<small>${escapeHtml(titleOf(f.dataset))}</small>` : ""}</a></li>`).join("");
  card.classList.remove("hidden");
  const details = getEl("featured-details");
  if (details && current) details.open = true; // 2026-12-14: the stories card leads now; views open only when one is on
}

function renderBasemapSelector(): void {
  const select = getEl("select-basemap");
  if (!select) return;
  select.innerHTML = BASEMAPS.map((b) => `<option value="${b.id}"${b.id === state.basemap ? " selected" : ""}>${escapeHtml(b.label)}</option>`).join("")
    + `<option value="gibs"${state.basemap === "gibs" ? " selected" : ""}>Satellite by date (NASA MODIS, ~250 m)</option>`
    + `<option value="none"${state.basemap === "none" ? " selected" : ""}>None (plain)</option>`;
  select.addEventListener("change", () => {
    state.basemap = select.value;
    try {
      if (!embedMode && !demoChanging) window.localStorage.setItem("bm.basemap", state.basemap); // 2026-12-13: an embed's (or the demo's) choice stays put
    } catch (_err) {
      // Storage can be unavailable (private mode); the choice still applies for this visit.
    }
    syncMapFiltersAndLayers();
    renderImageryControls();
    if (state.basemap === "gibs") ensureLatestImageryDate();
    else setCompare(false);
  });
}

function populateSpeciesFilter(): void {
  const select = getEl("filter-species");
  if (!select) return;
  const names = new Set<string>();
  for (const f of state.snapshotOccurrences) {
    const s = (f.properties as any).scientificName;
    if (typeof s === "string" && s) names.add(s);
  }
  for (const f of state.approvedOccurrences) {
    const s = (f.properties as any).scientificName;
    if (typeof s === "string" && s) names.add(s);
  }
  Array.from(names)
    .sort()
    .forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      select.appendChild(opt);
    });
}

/** Refresh the provisional overlay after a review decision (bypasses the 60 s edge cache once). */
async function reloadApprovedOverlay(): Promise<void> {
  if (!state.manifest) return;
  const url = resolveDataUrl(state.publicDataUrl, state.manifest.overlays.approved_observations.path);
  try {
    const fc = await fetchJsonWithTimeout(`${url}?t=${Date.now()}`, 5000);
    const dedup = deduplicateApprovedOverlay(fc.features || [], state.snapshotOwnIds);
    state.approvedOccurrences = dedup.uniqueFeatures;
    state.deduplicatedCount = dedup.duplicateCount;
    const map = state.mapInstance;
    if (state.usingMapLibre && map && map.getSource("approved")) {
      map.getSource("approved").setData({ type: "FeatureCollection", features: state.approvedOccurrences });
    } else {
      renderSvgMapFallback();
    }
  } catch (_err) {
    // The overlay refreshes on the next page load; the review itself is already saved.
  }
}

let demoStartHref = typeof window !== "undefined" ? window.location.href : ""; // 2026-12-13: the address the page opened with (Replay goes back to it)

/** Where the map was last pressed, and when: see onPanelLayout. */
let lastPress: { at: any; t: number } | null = null;
let detailsHidden = true;

/** The side panels changed: the map takes its new size. 2026-12-22: when a click on the map opens the details panel,
 *  what was clicked stays where it was (a resize alone keeps the middle, so it would jump), and out from under the panel. */
function onPanelLayout(): void {
  const map = state.mapInstance;
  if (!map || !state.usingMapLibre) return;
  const before = map.getCanvas().clientWidth;
  map.resize();
  const hidden = document.body.classList.contains("hide-right");
  if (hidden === detailsHidden) return;
  detailsHidden = hidden;
  const width = map.getCanvas().clientWidth;
  if (hidden || width === before || !lastPress || performance.now() - lastPress.t > 3000) return;
  map.panBy([(width - before) / 2, 0], { duration: 0 });
  const x = map.project(lastPress.at).x;
  if (x > width - 80) map.panBy([x - (width - 160), 0], { duration: 300 });
}

let askedNow = false; // this page opened with the question: no welcome note on top of it

async function bootstrap(): Promise<void> {
  demoStartHref = window.location.href;
  const askFirst = asksFirst(window.location.search, window.location.hash);
  if (opensOnAllFishes(window.location.search, window.location.hash, window.parent !== window)) {
    state.selectedMetric = ALL_FISHES;
    showRecordDots(false);
  }
  const nearFirst = new URLSearchParams(window.location.search).get("near") === "1";
  const riverFirst = (/^\d{10}$/.exec(new URLSearchParams(window.location.search).get("river") || "") || [""])[0];
  if (/[?&]((map|near)=1|river=\d{10})(&|$)/.test(window.location.search)) { // the river page's ways here; not part of the map's address
    const p = new URLSearchParams(window.location.search);
    p.delete("map"); p.delete("near"); p.delete("river");
    try { window.history.replaceState(window.history.state, "", `${window.location.pathname}${p.toString() ? `?${p}` : ""}${window.location.hash}`); window.sessionStorage.setItem(ASKED_KEY, "1"); } catch (_err) { /* stays */ }
  }
  if (new URLSearchParams(window.location.search).get("embed") === "1") setupEmbed();
  getEl("btn-explore-area")?.addEventListener("click", () => {
    const back = getEl("back-to-map");
    if (back && back.getClientRects().length) back.click(); // phones: down to the map
    exploreArea();
  });
  getEl("btn-find-river")?.addEventListener("click", askRiver);
  bindTools();
  if (askFirst && !embedMode) { askedNow = true; askRiver(); } else document.documentElement.classList.remove("asking");
  setupDetailsSheet(); // 2026-12-14: bottom sheet on narrow screens (full site and embeds)
  // 2026-12-11: drag the panel edges to resize; tabs on the map's edges hide and show the side panels.
  // 2026-12-15: the full site playing a story inside a frame (a How do I…? tour on the Stories page): the controls
  // panel starts hidden and the page hears when the map has drawn, as it does from an embed
  const framedTour = !embedMode && window.parent !== window && new URLSearchParams(location.search).get("demo") === "story";
  if (!embedMode) setupPanels(onPanelLayout,
    framedTour ? { hideLeft: true, onePanel: true, remember: false } : {});
  if (framedTour) revealEmbedWhenDrawn();
  bindFolds();
  bindFadeSwitch();
  bindControls();
  bindStage10Controls();
  bindClimateControls();
  renderRecordFilters();
  const apiStatus = await probeApiStatus();
  state.publicDataUrl = apiStatus.publicDataUrl;

  // Contributor/reviewer UI; independent of map data so it works even if the release fails to load.
  initContributions(
    {
      getMap: () => (state.usingMapLibre ? state.mapInstance : null),
      onReviewDecision: reloadApprovedOverlay,
      sensitiveByName: (name: string) => sensitiveByName(state.sensitive, name),
      rangeCheck: (name: string, lat: number, lon: number) => submissionRangeCheck(name, lat, lon),
    },
    apiStatus.online,
    embedMode // 2026-12-24: an embed asks who is signed in only when its contribution drawer opens
  ).catch(() => undefined);

  try {
    const saved = window.localStorage.getItem("bm.basemap");
    if (saved && (saved === "none" || saved === "gibs" || BASEMAPS.some((b) => b.id === saved))) state.basemap = saved;
    state.opacity = parseOpacity(embedMode ? null : window.localStorage.getItem("bm.opacity"));
  } catch (_err) {
    // Storage unavailable: keep the default basemap.
  }
  // 2026-12-13: an embed's default climate colouring is drawn lighter so the record dots stay clear (op= still wins)
  if (embedClimateDefault && !new URLSearchParams(location.search).get("op")) state.opacity.basins = 0.45;
  renderBasemapSelector();
  bindReliefControls();

  // 2026-12-23: ?diag=1, for people putting the map on their site: the frame shows its own size, scale and clicks
  if (new URLSearchParams(window.location.search).get("diag") === "1") {
    import("./diagnostics.js").then((d) => d.startDiagnostics({
      build: BUILD_ID, map: () => state.mapInstance, level: activeLevelKey,
      onPoint: (x, y) => { const m = state.mapInstance; return Boolean(m && onHostPoint(m, { point: { x, y }, lngLat: m.unproject([x, y]), originalEvent: {} })); },
      overlayCount: () => { const src: any = state.mapInstance?.getSource?.("embed-host-points"); return Number(src?._data?.features?.length || 0); },
    }, (window as any).pmtiles)).catch(() => undefined);
  }

  // 2026-12-24: the address names the map: its manifest starts now, beside the catalog (the later request reuses it)
  const named = new URLSearchParams(window.location.search).get("dataset") || "";
  if (/^[a-z0-9][a-z0-9-]{0,40}$/.test(named)) {
    fetch(resolveDataUrl(state.publicDataUrl, named === "default" ? "/releases/manifest.json" : `/releases/datasets/${named}/manifest.json`)).catch(() => undefined);
  }
  // Dataset catalog (optional): several datasets can be offered side by side.
  const catalog = await fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, "/releases/datasets.json"), 4000).catch(() => null);
  // 2026-12-24: a test copy of another map (LIFE_SKIP) is not offered; its own address still opens it
  state.datasets = normalizeCatalog(catalog).filter((d) => d.id === named || !LIFE_SKIP.has(d.id));
  mapsKnown = true;
  if (state.datasets.length < 2) leaveOpeningView(); // one map only (a demo): its records
  hucShared = catalog && catalog.shared && catalog.shared.huc8 && typeof catalog.shared.huc8 === "object" ? catalog.shared.huc8 : null; // 2026-12-13
  initHucUi();
  springsShared = catalog && catalog.shared && catalog.shared.springs && typeof catalog.shared.springs === "object" ? catalog.shared.springs : null; // 2026-12-15
  initSpringsUi();
  riversShared = catalog && catalog.shared && catalog.shared.rivers && typeof catalog.shared.rivers === "object" ? catalog.shared.rivers : null; // 2026-12-18
  initRiversUi();
  lakesShared = catalog && catalog.shared && catalog.shared.lakes && typeof catalog.shared.lakes === "object" ? catalog.shared.lakes : null; // 2026-12-18
  initLakesUi();
  // 2026-12-13: a long species list may come after "#" (/#species=K1,K2,...): read it as ?species=
  const fromHash = hashSpeciesSearch(window.location.search, window.location.hash);
  if (fromHash) {
    try { window.history.replaceState(window.history.state, "", `${window.location.pathname}${fromHash.search}${fromHash.hash}`); } catch (_err) { /* keep the address */ }
  }
  // 2026-12-19: a link by name alone (?taxon=Lucania goodei) opens the map with most records of the species the name
  // belongs to (/api/resolve: synonyms, authors and subspecies handled), with its accepted name
  const byGenus = genusOnlyLink(window.location.search); // 2026-12-19: ?taxon=Aphyosemion
  if (byGenus) {
    const p = new URLSearchParams(window.location.search);
    p.set("taxon", `genus:${byGenus}`);
    try { window.history.replaceState(window.history.state, "", `${window.location.pathname}?${p.toString().replace(/%3A/g, ":")}${window.location.hash}`); } catch (_err) { /* keep */ }
  }
  const byName = nameOnlyLink(window.location.search);
  if (byName) {
    let found: any = null;
    try {
      const r = await fetchJsonWithTimeout(`${window.location.origin}/api/resolve?name=${encodeURIComponent(byName)}`, 5000);
      found = r && (r.status === "found" || r.status === "several") && Array.isArray(r.matches) ? r.matches.find((m: any) => m && m.accepted_name && m.maps && m.maps.length) : null;
    } catch (_err) { found = null; }
    const mapId = found && !new URLSearchParams(window.location.search).get("dataset") ? String(found.maps[0].id) : "";
    const next = withResolvedName(window.location.search, mapId, found ? String(found.accepted_name) : byName);
    try { window.history.replaceState(window.history.state, "", `${window.location.pathname}${next}${window.location.hash}`); } catch (_err) { /* keep the address */ }
  }
  // 2026-12-12: a species link that names no map opens the map with most records of it (species-maps.json)
  let multiSpeciesPlan: MultiSpeciesLinkPlan | null = null;
  // 2026-12-31: in an embed ?species= chooses the species; its report filled a narrow frame and was cut off
  if (embedMode && /[?&]species=[A-Za-z0-9]+(&|$)/.test(window.location.search)) {
    const next = embedSpeciesSearch(window.location.search, await loadSpeciesMaps(), state.datasets.map((d) => d.id));
    if (next) try { window.history.replaceState(window.history.state, "", next + window.location.hash); } catch (_err) { /* keep the address */ }
  }
  const shorthand = speciesLinkKey(window.location.search);
  if (!shorthand.key && shorthand.search) {
    try { window.history.replaceState(window.history.state, "", shorthand.search + window.location.hash); } catch (_err) { /* keep the address */ }
  }
  if (shorthand.key) {
    const idx = state.datasets.length > 1 ? await loadSpeciesMaps() : null;
    speciesLinkPlan = planSpeciesLink(window.location.search, idx, state.datasets.map((d) => d.id));
    if (speciesLinkPlan.search) {
      try { window.history.replaceState(window.history.state, "", speciesLinkPlan.search + window.location.hash); } catch (_err) { /* keep the address */ }
    }
  } else if (parseSpeciesKeys(new URLSearchParams(window.location.search).get("species")).length >= 2) {
    const idx = state.datasets.length > 1 ? await loadSpeciesMaps() : null;
    multiSpeciesPlan = planMultiSpeciesLink(window.location.search, idx, state.datasets.map((d) => d.id));
  }
  // 2026-12-13: /?taxon=genus:X or family:Y without a map opens the map with most of its species
  let taxonMapId = "";
  if (state.datasets.length > 1 && /(^|[?&])taxon=(genus|family)(:|%3A)/i.test(window.location.search) && !new URLSearchParams(window.location.search).get("dataset")) {
    taxonMapId = planTaxonLink(window.location.search, await loadSpeciesMaps(), state.datasets.map((d) => d.id)).datasetId;
  }
  state.dataset = pickDataset(state.datasets, new URLSearchParams(window.location.search).get("dataset")
    || (speciesLinkPlan && speciesLinkPlan.datasetId)
    || (multiSpeciesPlan && multiSpeciesPlan.datasetId)
    || taxonMapId
    || null);
  renderDatasetSelector();
  renderFeatured();
  initChecklist({ basin: basinForList, openBasin: () => (lifeView.id && lifeView.life ? { id: lifeView.id, name: lifeView.title } : null),
    findBasins: async (q) => { await loadSearchNames(); return basinItems(basinNames, q, state.levels.find((l) => l.primary)?.key ?? "06", 24, (cc: string) => countryName(cc, navigator.language || "en"))
      .map((b) => ({ id: String(b.act.id), name: b.label, detail: b.detail })); },
    basinsAt: basinsOfPoints, showSites: embedMode ? null : addToLocalities,
    loadMaps: loadSpeciesMaps, loadNames: loadSpeciesNames, loadOther: loadFishNames, liveIds: () => state.datasets.map((d) => d.id),
    openMapNames, linkFor: (params) => `${window.location.pathname}?${new URLSearchParams(params).toString().replace(/%2C/g, ",")}` });

  const manifestUrl = resolveDataUrl(state.publicDataUrl, state.dataset ? state.dataset.manifest_path : "/releases/manifest.json");
  const manifest: ReleaseManifest = await fetchJsonWithTimeout(manifestUrl, 5000);
  state.manifest = manifest;
  applyReleaseYearRange(manifest);
  const taxonomyReady = loadTaxonomy(manifest).then(() => initTaxonSearch()).catch(() => undefined);
  populateBasinControls(manifest);
  state.initialView = parseView(window.location.search, isoDate(new Date()));
  if (!embedMode) mapViewsLoad = fetchJsonWithTimeout("/map-views.json", 8000).catch(() => null);
  applyViewEarly(state.initialView);
  state.countriesReady = loadCountries(manifest).catch(() => undefined);

  const versionBadge = getEl("badge-version");
  const provText = getEl("provenance-text");
  if (versionBadge) versionBadge.className = "data-line";
  syncProvenance();
  updateEmbedBar();
  if (provText) {
    provText.innerHTML = `
      <strong>Snapshot:</strong> ${escapeHtml(manifest.current_version)} (${escapeHtml(manifest.counts.occurrences)} records,
      ${escapeHtml(manifest.counts.species)} species, ${escapeHtml(manifest.counts.basins)} basins)<br/>
      <strong>Attribution:</strong> ${escapeHtml(manifest.attribution)}<br/>
      <strong>Generated:</strong> ${escapeHtml(manifest.generated_at)}
    ` + leftOutHtml((manifest as any).counts, escapeHtml)
      + farProvenanceHtml((manifest as any).counts, Boolean(state.recordFilters.showFar), escapeHtml)
      + `<p class="cite-row"><button type="button" class="link-btn" id="cite-btn">Cite this map</button>
         <span class="muted-note" id="cite-status" role="status"></span></p><pre class="cite" id="cite-text" hidden></pre><p class="cite-files" id="cite-files" hidden></p>`
      + companionHtml();
    bindCiteButton();
    getEl("far-toggle")?.addEventListener("click", () => setShowFar(!state.recordFilters.showFar));
  }

  renderAlertsCard(manifest);

  // Probe PMTiles HTTP 206 byte-range delivery directly from R2 / static layer URL. 2026-12-24: only the full site shows
  // the badge, and the map no longer waits for the two answers.
  if (!embedMode) void showRangeBadge(manifest);

  // Load GeoJSON inspection mirrors + approved overlay for filtering, deduplication, and SVG fallback.
  // GeoJSON mirrors are only published for small releases (SVG fallback + species filter);
  // large real releases rely on PMTiles alone.
  const emptyFc = { type: "FeatureCollection", features: [] as GeoJsonFeature[] };
  const basinsGeoPath = manifest.layers.basins.geojson_path;
  const occGeoPath = manifest.layers.occurrences.geojson_path;
  const ownIdsPath = manifest.layers.snapshot_own_occurrence_ids;
  const approvedUrl = resolveDataUrl(
    state.publicDataUrl,
    manifest.overlays.approved_observations.path
  );

  const [basinsFc, occFc, ownIds, approvedFc] = await Promise.all([
    basinsGeoPath
      ? fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, basinsGeoPath), 8000).catch(() => emptyFc)
      : Promise.resolve(emptyFc),
    occGeoPath
      ? fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, occGeoPath), 8000).catch(() => emptyFc)
      : Promise.resolve(emptyFc),
    ownIdsPath
      ? fetchJsonWithTimeout(resolveDataUrl(state.publicDataUrl, ownIdsPath), 5000).catch(() => [])
      : Promise.resolve([]),
    fetchJsonWithTimeout(approvedUrl, 5000).catch(() => ({
      type: "FeatureCollection",
      features: [],
    } as ApprovedOverlayFeatureCollection)),
  ]);

  state.basinsGeojson = basinsFc.features || [];
  state.snapshotOccurrences = occFc.features || [];

  const snapshotIds = new Set<string>(
    state.snapshotOccurrences
      .map((f) => (f.properties as any).occurrenceID)
      .filter((id): id is string => typeof id === "string")
  );
  // Large releases publish only basinmap.org's own occurrenceIDs found in the GBIF snapshot.
  for (const id of Array.isArray(ownIds) ? ownIds : []) {
    if (typeof id === "string") snapshotIds.add(id);
  }
  state.snapshotOwnIds = snapshotIds;
  const dedup = deduplicateApprovedOverlay(approvedFc.features || [], snapshotIds);
  state.approvedOccurrences = dedup.uniqueFeatures;
  state.deduplicatedCount = dedup.duplicateCount;

  populateSpeciesFilter();
  const speciesRow = getEl("filter-species-row");
  if (speciesRow && state.snapshotOccurrences.length === 0 && state.approvedOccurrences.length === 0) {
    speciesRow.classList.add("hidden");
  }

  if (embedMode && !webglAvailable()) showEmbedNoMap(); // 2026-12-14
  // 2026-12-24: the opening view first, so the map starts there: it used to open on the world, load its tiles, and fly
  // (about 60% of an embed's tile requests were dropped on the way)
  if (opensSomewhere(state.initialView)) await Promise.race([Promise.all([taxonomyReady, countriesHere, state.initialView.taxon || state.initialView.species?.length ? Promise.all([loadSpeciesLite(), sensitiveReady]) : null]), new Promise((r) => setTimeout(r, 4000))]);
  openingView = openingViewOf(state.initialView);
  if (!openingView) mapViews = await Promise.race([mapViewsLoad, new Promise((r) => setTimeout(r, 1500, null))]);
  else void mapViewsLoad?.then((v) => { mapViews = v; }); // for "Fit records"
  const mlReady = initMapLibreIfAvailable();
  if (openedOnHostPoints) refreshHostOverlayColours?.opened();
  await taxonomyReady;
  if (!embedMode) setTimeout(() => void loadSpeciesLite(), 4000); // the fit of a species chosen later leaves its strays out
  // The taxon search replaces the old name dropdown when the release has a species index.
  if (speciesRow && state.taxonEntries.length) speciesRow.classList.add("hidden");
  if (!mlReady) {
    switchToSvgFallback("Interactive Vector SVG (PMTiles-backed)");
  }

  const stopWatch = embedMode ? sayReadyOutOfSight() : () => undefined;
  // A shared link restores its view (Stage 13) and opens its report (?report=...); otherwise auto-select
  // the first basin of small demo releases.
  reportFromAddress = true;
  let openedReport = false;
  try { openedReport = await openReportFromLink(); } finally { reportFromAddress = false; }
  const openedSearch = window.location.search;
  const countriesBeforeView = Boolean(state.countries);
  await applyViewLate(state.initialView);
  // 2026-12-19: the fit's home-region clip needs countries.json; when it came after the view, fit again once
  if (!countriesBeforeView && !state.initialView.camera && !openedReport && !openedOnHostPoints) {
    void state.countriesReady.then(() => { if (state.countries && state.selection && !userMovedMap) fitToSelection(); });
  }
  if (!openedReport) { fromHistory = true; void openPointFromLink().finally(() => { fromHistory = Boolean(riverFirst); }); } // 2026-12-13: /?lat=..&lon=.. opens the basin there
  const demoSpec = parseDemo(demoStartHref.slice(demoStartHref.indexOf("?") >= 0 ? demoStartHref.indexOf("?") : demoStartHref.length).split("#")[0]);
  if (demoSpec && !openedReport) void startDemo(demoSpec); // 2026-12-13: autoplay demo
  void startPointsFile(); // 2026-12-19: points=
  state.viewReady = true;
  stopWatch();
  openingViewSet();
  if (nearFirst && !embedMode) { askedNow = true; exploreArea(); }
  if (riverFirst && !embedMode) { 
    askedNow = fromHistory = true; // opened by the address: Back leaves, as from any link
    void openRiverFromLink(riverFirst, undefined, Boolean(state.initialView.camera)).finally(() => { fromHistory = false; if (!state.initialView.camera) sayWhichDots(); });
  }
  if (!embedMode) setTimeout(() => void loadWorldNames(), 4000); // 2026-12-24: before the first basin is pointed at
  const waiting = waitingTool(toolStore(), Date.now());
  // 2026-12-25: a page opened to show a report, a river or a species shows that; the comparison left unfinished before is dropped
  const asLink = openedReport || (!state.initialView.camera && (riverFirst || (waiting === "basins" && state.initialView.taxon)));
  if (waiting && asLink) toolStore(null);
  else if (waiting && !embedMode) { askedNow = true; closeWelcome(); void runTool(waiting); } // from the address, or from the map before
  if (menuAsked && !embedMode) closeWelcome();
  const menu: any = getEl("tools-dialog");
  if (menu?.open) drawTools(toolAvailable); // opened before this map was read
  else if (menuAsked && !embedMode && !menu?.dataset.shown) openTools();
  watchFirstAction(); // 2026-12-22
  if (!embedMode && window.parent === window) {
    window.addEventListener("popstate", (e) => void onHistoryStep(e));
    getEl("skip-map")?.addEventListener("click", (e: Event) => { // not by the hash: the address is the view's
      e.preventDefault();
      if (getEl("river-ask")) closeQuestion();
      ((document.querySelector(".maplibregl-canvas") || getEl("map-area")) as HTMLElement | null)?.focus();
    });
  }
  bindPlaceBar(); // 2026-12-22: here, not with the country list, so the chips work on maps without countries too
  scheduleUrlSync();
  if (embedMode) {
    sayReady();
    monitorInitialEmbedMap();
    refreshHostOverlayColours?.attach(); // points that came before now
  }
  // Stage 19 part 4: ?tour=1 starts the tour (a link for challenge judges); a first visit is offered it.
  if (!embedMode) {
    if (new URLSearchParams(openedSearch).get("tour") === "1") setTimeout(() => startTour(), 600);
    else if (state.usingMapLibre || state.basinsGeojson.length) setTimeout(() => offerTour(openedSearch), 1500); // the simplified map has nothing to tour
  }
  if (openedReport || riverFirst || nearFirst || hasView(state.initialView)) return;
  if (state.basinsGeojson.length > 0) {
    loadAndRenderBasinShard(
      state.basinsGeojson[0].properties as unknown as BasinScalarProperties
    );
  }
}

if (typeof document !== "undefined") {
  bootstrap().catch((err) => {
    if (embedMode) { // 2026-12-24: the host can show its own map; the frame says why
      document.documentElement.classList.remove("embed-boot");
      monitorInitialEmbedMap();
    }
    const hud = getEl("hud-engine");
    if (hud) {
      hud.textContent = `The map could not start: ${err?.message || err}`;
      hud.classList.remove("hidden");
    }
  });
}

