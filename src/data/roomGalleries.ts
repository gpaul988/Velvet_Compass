export type RoomGalleryPhoto = {
  src: string
  alt: string
}

export const roomPhotoGalleries: Record<string, RoomGalleryPhoto[]> = {
  'garden-room': [
    { src: '/images/rooms/garden-room.jpg', alt: 'A quiet, warmly lit guest room with a garden-facing window' },
    { src: '/images/rooms/garden-room-window.jpg', alt: 'A bright hotel bedroom with crisp white bedding' },
    { src: '/images/rooms/garden-room-bed.jpg', alt: 'A blue velvet cushion resting on white bed linen' },
    { src: '/images/rooms/garden-room-linen.jpg', alt: 'A neatly made bed beside a bright window and green view' },
    { src: '/images/rooms/garden-room-detail.jpg', alt: 'A neatly made hotel bed with fresh white linen' },
    { src: '/images/rooms/garden-room-view.jpg', alt: 'A light-filled bedroom with generous windows' },
  ],
  'terrace-suite': [
    { src: '/images/rooms/terrace-suite.jpg', alt: 'A calm suite bedroom with space to unwind' },
    { src: '/images/rooms/terrace-suite-overview.jpg', alt: 'An elegant hotel bedroom with a sitting area' },
    { src: '/images/rooms/terrace-suite-bedroom.jpg', alt: 'A warmly furnished hotel bedroom' },
    { src: '/images/rooms/terrace-suite-window.jpg', alt: 'A comfortable bedroom beside a curtained window' },
    { src: '/images/rooms/terrace-suite-lounge.jpg', alt: 'A suite lounge with generous seating' },
    { src: '/images/rooms/terrace-suite-view.jpg', alt: 'A bedroom looking out to green surroundings' },
  ],
  'velvet-residence': [
    { src: '/images/rooms/velvet-residence.jpg', alt: 'A spacious private residence bedroom' },
    { src: '/images/rooms/velvet-residence-bedroom.jpg', alt: 'A refined bedroom with a large bed' },
    { src: '/images/rooms/velvet-residence-entry.jpg', alt: 'A warm wooden entry detail in a guest suite' },
    { src: '/images/rooms/velvet-residence-lounge.jpg', alt: 'A private suite lounge with a comfortable sofa' },
    { src: '/images/rooms/velvet-residence-vanity.jpg', alt: 'A wooden vanity and mirror in a hotel room' },
    { src: '/images/rooms/velvet-residence-suite.jpg', alt: 'A canopy bed in a generous guest suite' },
  ],
}

export const fallbackRoomGallery = roomPhotoGalleries['garden-room']
