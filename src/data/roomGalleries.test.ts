import { describe, expect, it } from 'vitest'
import { fallbackRoomGallery, roomPhotoGalleries } from './roomGalleries'

describe('room photo galleries', () => {
  it('provides more than five distinct photos for each preview room', () => {
    for (const [slug, gallery] of Object.entries(roomPhotoGalleries)) {
      expect(gallery.length, slug).toBeGreaterThan(5)
      expect(new Set(gallery.map((photo) => photo.src)).size, slug).toBe(gallery.length)
      expect(gallery.every((photo) => photo.alt.trim().length > 0), slug).toBe(true)
    }
  })

  it('provides a gallery for live room types without published photography', () => {
    expect(fallbackRoomGallery.length).toBeGreaterThan(5)
  })
})
