import { useEffect } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'

export type HotelLocation = {
  slug: string
  name: string
  address: string
  city: string
  country: string
  phone: string | null
  email: string | null
  website_url: string | null
  latitude: number | null
  longitude: number | null
}

const hotelMarker = L.divIcon({
  className: 'hotel-location-marker',
  html: '<span></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
})

function FitLocations({ locations }: { locations: HotelLocation[] }) {
  const map = useMap()

  useEffect(() => {
    if (locations.length === 1) {
      const location = locations[0]
      map.setView([location.latitude!, location.longitude!], 14)
      return
    }
    if (locations.length > 1) {
      const bounds = L.latLngBounds(locations.map((location) => [location.latitude!, location.longitude!]))
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 })
    }
  }, [locations, map])

  return null
}

export function HotelLocationsMap({ locations }: { locations: HotelLocation[] }) {
  const mappedLocations = locations.filter((location) => (
    Number.isFinite(location.latitude)
    && Number.isFinite(location.longitude)
    && location.latitude !== null
    && location.longitude !== null
  ))

  if (mappedLocations.length === 0) {
    return <div className="locations-map-empty">
      <span className="public-eyebrow"><i /> {locations.length ? 'MAP DETAILS IN PROGRESS' : 'HOTEL LOCATIONS'}</span>
      <h2>{locations.length ? 'Verified map pins are being prepared.' : 'No published hotel locations yet.'}</h2>
      <p>{locations.length
        ? locations.length === 1
          ? 'The published hotel has no verified map coordinates yet. Its address and directions are listed below.'
          : `None of the ${locations.length} published hotels have verified map coordinates yet. Addresses and directions are listed below.`
        : 'Published hotel locations will appear here with their verified addresses and directions.'}</p>
    </div>
  }

  const unmappedCount = locations.length - mappedLocations.length

  return <>
    <div className="locations-map-coverage" role="status">
      Showing {mappedLocations.length} of {locations.length} published {locations.length === 1 ? 'hotel location' : 'hotel locations'} on the map.
      {unmappedCount > 0 && ` Add verified coordinates to ${unmappedCount} ${unmappedCount === 1 ? 'hotel profile' : 'hotel profiles'} to show every location.`}
    </div>
    <MapContainer className="hotel-locations-map" center={[mappedLocations[0].latitude!, mappedLocations[0].longitude!]} zoom={13} scrollWheelZoom={false}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitLocations locations={mappedLocations} />
      {mappedLocations.map((location) => {
        const mapUrl = `https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=16/${location.latitude}/${location.longitude}`
        return <Marker key={location.slug} position={[location.latitude!, location.longitude!]} icon={hotelMarker}>
          <Popup>
            <strong>{location.name}</strong>
            <br />
            {[location.address, location.city, location.country].filter(Boolean).join(', ')}
            <br />
            <a href={mapUrl} target="_blank" rel="noreferrer">Open directions</a>
          </Popup>
        </Marker>
      })}
    </MapContainer>
  </>
}
