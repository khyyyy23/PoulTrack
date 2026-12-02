import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeSensorData,sensorFreshness,SENSOR_STALE_MS} from './sensorData.js'

test('sensor values preserve units and feed detection uses the 10 cm boundary', () => {
  const reading = normalizeSensorData({waterLevel:391,feedDistance:10,temperature:24.5,humidity:93,updatedAt:1794800000000})
  assert.equal(reading.waterLevel,391)
  assert.equal(reading.feedDistance,10)
  assert.equal(reading.feedStatus,'FEEDS DETECTED')
  assert.equal(reading.temperature,24.5)
  assert.equal(reading.humidity,93)
  assert.equal(normalizeSensorData({feedDistance:10.01}).feedStatus,'LOW OR EMPTY')
})

test('no echo and missing or invalid numbers cannot become zero readings', () => {
  for (const value of [null,undefined,'', ' ',false,{},'NaN',Infinity,-1,0]) {
    assert.equal(normalizeSensorData({feedDistance:value}).feedStatus,'NO ECHO')
  }
  assert.equal(normalizeSensorData({feedDistance:7,feedStatus:'NO ECHO'}).feedDistance,null)
  const reading = normalizeSensorData({waterLevel:0,temperature:0,humidity:0})
  assert.equal(reading.waterLevel,0)
  assert.equal(reading.temperature,0)
  assert.equal(reading.humidity,0)
  assert.equal(normalizeSensorData({humidity:101,temperature:-999,waterLevel:false}).humidity,null)
  assert.equal(normalizeSensorData(null),null)
  assert.equal(normalizeSensorData([]),null)
})

test('cached, disconnected and unknown-time readings are never labeled recent', () => {
  const now = 1794800000000
  assert.equal(sensorFreshness({updatedAt:now},true,now),'recent')
  assert.equal(sensorFreshness({updatedAt:now-SENSOR_STALE_MS-1},true,now),'stale')
  assert.equal(sensorFreshness({updatedAt:now},false,now),'disconnected')
  assert.equal(sensorFreshness({updatedAt:null},true,now),'unknown')
  assert.equal(sensorFreshness({updatedAt:now+60000},true,now),'unknown')
  assert.equal(sensorFreshness(null,true,now),'unavailable')
})
