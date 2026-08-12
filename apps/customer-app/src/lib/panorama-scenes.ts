/**
 * Local 360° equirectangular panoramas (2:1) in /public/panoramas/.
 * Replace with real venue captures when available.
 */
export interface PanoramaScene {
  id: string;
  label: string;
  url: string;
}

export const VENUE_PANORAMA_SCENES: PanoramaScene[] = [
  {
    id: 'main-hall',
    label: 'Main hall',
    url: '/panoramas/warm_reception_dinner.jpg',
  },
  {
    id: 'wedding-hall',
    label: 'Wedding hall',
    url: '/panoramas/wedding_hall.jpg',
  },
  {
    id: 'garden',
    label: 'Garden lawn',
    url: '/panoramas/garden_lawn.jpg',
  },
  {
    id: 'reception',
    label: 'Reception',
    url: '/panoramas/anniversary_lounge.jpg',
  },
  {
    id: 'stage',
    label: 'Stage & dining',
    url: '/panoramas/banquet_studio.jpg',
  },
];

export function getVenuePanoramaScenes(_venueName?: string): PanoramaScene[] {
  return VENUE_PANORAMA_SCENES;
}
