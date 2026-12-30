/**
 * Single place to edit homepage copy and placeholder wheel sectors.
 * Keep slot angles evenly spaced around 360° or adjust freely.
 */
export const SITE_CONFIG = {
  mark: 'PV',
  title: 'Paul Valla',
  subtitle: 'Base shell for an interactive homepage & resume.',
  slots: [
    {
      id: 'about',
      index: '01',
      label: 'About',
      angleDeg: 0,
      status: 'Empty slot',
      body: 'Reserved for an introduction, bio, or interactive scene centerpiece.',
    },
    {
      id: 'experience',
      index: '02',
      label: 'Experience',
      angleDeg: 90,
      status: 'Empty slot',
      body: 'Reserved for roles, timeline nodes, or work history.',
    },
    {
      id: 'projects',
      index: '03',
      label: 'Projects',
      angleDeg: 180,
      status: 'Empty slot',
      body: 'Reserved for selected builds, experiments, and links.',
    },
    {
      id: 'contact',
      index: '04',
      label: 'Contact',
      angleDeg: 270,
      status: 'Empty slot',
      body: 'Reserved for contact links and social profiles.',
    },
  ],
};
