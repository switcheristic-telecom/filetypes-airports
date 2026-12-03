import type { Airport } from "@/utils/airport";

// Text Layer
import { TextLayer } from "@deck.gl/layers/typed";
import { CollisionFilterExtension } from "@deck.gl/extensions/typed";

// Icon Layer
import { SpinningIconLayer } from "./spinning-icon-layer";
import { IconLayer } from "@deck.gl/layers/typed";

import type { PickingInfo } from "@deck.gl/core/typed";
import { MapViewState } from "./map-config";

// Animation helper
import { mix, unmix, remap } from "@/utils/math";
import easingsFunctions from "@/utils/easing";
import { THUMBNAILS_MAPPING } from "@/data/thumbnail-mapping";
import { getThumbnailIconName, SPRITE_SHEET_URL } from "@/utils/thumbnail";

import { md5 } from "js-md5";

import convert from "color-convert";

interface LayerFromAirportsArgs {
  airports: Airport[];
  onClick?: (info: PickingInfo) => void;
}

/***************************
 *******TEXT LAYER*******
 ***************************/

interface TextLayerFromAirportsArgs extends LayerFromAirportsArgs {
  fontSize?: number;
  sizeMaxPixels?: number;
  sizeMinPixels?: number;
  noOverlap?: boolean;
}

export const textLayerFromAirports = ({
  airports,
  fontSize = 22,
  sizeMaxPixels = 48,
  sizeMinPixels = 10,
  noOverlap = true,
  onClick,
}: TextLayerFromAirportsArgs) => {
  if (!airports) {
    return null;
  }

  // The background position attribute supplies one position for each text block

  const textLayer = new TextLayer({
    id: "airport-iata-codes-layer",
    data: airports,
    pickable: true,
    characterSet: "auto",
    fontSettings: {
      buffer: 32,
    },
    fontFamily: "monospace",
    fontWeight: "bold",

    // TextLayer options
    getText: (d: Airport) => d.iata_code || "",
    getPixelOffset: (d) => [0, fontSize / 2],
    getPosition: (d: Airport) => [d.longitude, d.latitude],

    getColor: (d) => [255, 255, 0],
    getSize: (d) => 1,
    sizeScale: fontSize,
    sizeMaxPixels,
    sizeMinPixels,
    maxWidth: 64 * 12,
    background: true,
    backgroundPadding: [2, 0, 2, -2],
    getBackgroundColor: [50, 50, 50, 255],

    // CollideExtension options
    collisionEnabled: noOverlap,
    // getCollisionPriority: (d) => Math.log10(d.population),
    collisionTestProps: {
      sizeScale: fontSize * 2,
      sizeMaxPixels: sizeMaxPixels * 2,
      sizeMinPixels: sizeMinPixels * 2,
    },
    onClick: onClick,
    extensions: [new CollisionFilterExtension()],
  });
  return textLayer;
};

/***************************
 *******ICON LAYER*******
 ***************************/

interface IconLayerFromAirportsArgs extends LayerFromAirportsArgs {
  timeInMs?: number;
  spinning?: boolean;
  noOverlap?: boolean;
}

export const iconLayerFromAirports = ({
  airports,
  timeInMs = 0,
  spinning = true,
  noOverlap = false,
  onClick,
}: IconLayerFromAirportsArgs) => {
  if (!airports) {
    return null;
  }

  const LOOP_LENGTH = 3600;

  const time = spinning ? (timeInMs % LOOP_LENGTH) / LOOP_LENGTH : 0;

  const iconLayer = new SpinningIconLayer({
    id: "airport-icons-layer",
    data: airports,
    pickable: true,
    iconAtlas: SPRITE_SHEET_URL,
    iconMapping: THUMBNAILS_MAPPING,
    getIcon: getThumbnailIconName,
    getPosition: (d: Airport) => [d.longitude, d.latitude],
    getPixelOffset: [0, -30],
    getSize: 48,
    sizeScale: 1,
    getAngle: 0,
    getYAngleOffset: (d: Airport) => {
      if (!spinning) return 0;

      const offset = md5.array(d.iata_code).reduce((a, b) => a + b, 0);
      return offset % 360;
    },
    getYAngle: (time * 360) % 360,
    billboard: true,
    // CollideExtension options
    collisionEnabled: noOverlap,
    collisionTestProps: {
      sizeScale: 48,
      sizeMaxPixels: 24,
      sizeMinPixels: 24,
    },
    getCollisionPriority: (d: Airport) => {
      const icon = getThumbnailIconName(d);
      if (icon.includes("fallback")) {
        return -1000;
      }
      return 1000;
    },

    extensions: [new CollisionFilterExtension()],

    onClick: onClick,
  });
  return iconLayer;
};

/***************************
 *******ARC LAYER*******
 ***************************/

import { ArcLayer } from "@deck.gl/layers/typed";

interface ArcLayerFromAirportsArgs {
  fromAirport: Airport | undefined;
  toAirport: Airport | undefined;
  timeInMs?: number;
}

export const arcLayerFromAirports = ({
  fromAirport,
  toAirport,
  timeInMs = 0,
}: ArcLayerFromAirportsArgs) => {
  if (!fromAirport || !toAirport) {
    return undefined;
  }

  const SOURCE_HUE = 0;
  const TARGET_HUE = 180;
  const SATURATION = 80;
  const LIGHTNESS = 60;
  const sourceColorHSL: number[] = [SOURCE_HUE, SATURATION, LIGHTNESS - 20];
  const targetColorHSL: number[] = [TARGET_HUE, SATURATION, LIGHTNESS + 90];

  const LOOP_LENGTH = 2000;

  const time = (timeInMs % LOOP_LENGTH) / LOOP_LENGTH;
  // time = easingsFunctions.easeOutSine!(time);

  sourceColorHSL[0] = (sourceColorHSL[0]! + time * 360) % 360;
  targetColorHSL[0] = (targetColorHSL[0]! + time * 360) % 360;

  // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
  const sourceColorRGB = convert.hsl.rgb(sourceColorHSL) as [
    number,
    number,
    number,
  ];
  // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
  const targetColorRGB = convert.hsl.rgb(targetColorHSL) as [
    number,
    number,
    number,
  ];

  const arcLayer = new ArcLayer({
    id: "airport-arcs-layer",
    data: [{ from: fromAirport, to: toAirport }],
    // pickable: true,
    getSourcePosition: (d: { from: Airport; to: Airport }) => {
      return [d.from.longitude, d.from.latitude];
    },
    getTargetPosition: (d: { from: Airport; to: Airport }) => {
      return [d.to.longitude, d.to.latitude];
    },
    getSourceColor: sourceColorRGB,
    getTargetColor: targetColorRGB,
    getWidth: 4,
    getWidthScale: 1,
    getHeight: 0.5,
    getHeightScale: 0,
    getTilt: 5,
    getDashArray: [1, 1],
    getDashRatio: 0.5,
    getDashOffset: 0,
    getOpacity: 1,
    // onClick: onClick,
  });
  return arcLayer;
};
