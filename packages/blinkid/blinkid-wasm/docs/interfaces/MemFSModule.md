[**@microblink/blinkid-wasm**](../README.md)

***

[@microblink/blinkid-wasm](../README.md) / MemFSModule

# Interface: MemFSModule

## Properties

### FS?

> `optional` **FS?**: `object`

#### readdir()?

> `optional` **readdir**(`path`): `string`[]

##### Parameters

###### path

`string`

##### Returns

`string`[]

#### stat()?

> `optional` **stat**(`path`): `object`

##### Parameters

###### path

`string`

##### Returns

`object`

###### size

> **size**: `number`

***

### FS\_createDataFile

> **FS\_createDataFile**: (`parent`, `name`, `data`, `canRead`, `canWrite`, `canOwn?`) => `void`

#### Parameters

##### parent

`string`

##### name

`string`

##### data

`Uint8Array`

##### canRead

`boolean`

##### canWrite

`boolean`

##### canOwn?

`boolean`

#### Returns

`void`

***

### FS\_createPath

> **FS\_createPath**: (`parent`, `path`, `canRead`, `canWrite`) => `void`

#### Parameters

##### parent

`string`

##### path

`string`

##### canRead

`boolean`

##### canWrite

`boolean`

#### Returns

`void`

***

### FS\_readFile

> **FS\_readFile**: (`path`) => `Uint8Array`

#### Parameters

##### path

`string`

#### Returns

`Uint8Array`

***

### FS\_unlink

> **FS\_unlink**: (`path`) => `void`

#### Parameters

##### path

`string`

#### Returns

`void`
