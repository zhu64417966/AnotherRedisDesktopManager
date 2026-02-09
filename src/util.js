export default {
  data: {},
  get(name) {
    return this.data[name];
  },
  set(name, value) {
    this.data[name] = value;
  },
  bufVisible(buf) {
    if (typeof buf == 'string') {
      return true;
    }

    return buf.equals(Buffer.from(buf.toString()));
  },
  bufToString(buf, forceHex = false) {
    // if (typeof buf == 'string') {
    //   return buf;
    // }

    if (!Buffer.isBuffer(buf)) {
      return buf;
    }

    if (!forceHex && this.bufVisible(buf)) {
      return buf.toString();
    }

    return this.bufToHex(buf);
  },
  bufToHex(buf) {
    let result = buf.toJSON().data.map(item => {
      if (item >= 32 && item <= 126) {
        return String.fromCharCode(item);
      }
      return "\\x" + item.toString(16).padStart(2, 0);
    });

    return result.join('');
  },
  xToBuffer(str) {
    let result = '';

    for(var i = 0; i < str.length;) {
      if (str.substr(i, 2) == "\\x") {
        result += str.substr(i + 2, 2);
        i+=4;
      }
      else {
        result += Buffer.from(str[i++]).toString('hex')
      }
    }

    return Buffer.from(result, 'hex');
  },
  binaryStringToBuffer(str) {
    const groups = str.match(/[01]{8}/g);
    const numbers = groups.map(binary => parseInt(binary, 2))

    return Buffer.from(new Uint8Array(numbers));
  },
  cutString(string, maxLength = 20) {
    if (string.length <= maxLength) {
      return string;
    }

    return string.substr(0, maxLength) + '...';
  },
  isJson(string) {
    try {
      let obj = JSON.parse(string);
      return !!obj && typeof obj === 'object';
    } catch (e) {}

    return false;
  },
  isPHPSerialize(str) {
    const phpSerialize = require('php-serialize');

    try {
      phpSerialize.unserialize(str);
      return true;
    }catch (e) {}

    return false;
  },
  isMsgpack(buf) {
    const decode = require('@msgpack/msgpack').decode;
    try {
      const result = decode(buf);
      if (typeof result === 'object') {
        return true;
      }
    }
    catch (e) {
      return false;
    }

    return false;
  },
  brotliToString(buf) {
    const decompress = require('brotli/decompress');
    try {
      let decompressed = decompress(buf);
      return Buffer.from(decompressed).toString();
    }catch (e) {
      return false;
    }

    return false;
  },
  base64Encode(str) {
    return (new Buffer(str, 'utf8')).toString('base64');
  },
  base64Decode(str) {
    return (new Buffer(str, 'base64')).toString('utf8');
  },
  humanFileSize(size = 0) {
    if (!size) {
      return 0;
    }
    var i = Math.floor(Math.log(size) / Math.log(1024));
    return (size / Math.pow(1024, i)).toFixed(2) * 1 + ['B', 'kB', 'MB', 'GB', 'TB'][i];
  },
  cloneObjWithBuff(object) {
    let clone = JSON.parse(JSON.stringify(object));

    for (let i in clone) {
      if ((typeof clone[i] === 'object') && (clone[i].type === 'Buffer')) {
        clone[i] = Buffer.from(clone[i]);
      }
    }

    return clone;
  },
  keysToList(keys) {
    return keys.map(key => {
      return {
        name: this.bufToString(key),
        nameBuffer: key.toJSON(),
      };
    });
  },
  keysToTree(keys, separator = ':', openStatus = {}) {
    let tree = {};
    keys.forEach(key => {
      let currentNode = tree;
      let keyStr = this.bufToString(key);
      let keySplited = keyStr.split(separator);
      let lastIndex = keySplited.length - 1;

      keySplited.forEach((value, index) => {
        // key node
        if (index === lastIndex) {
          currentNode[keyStr + '`k`'] = {
            keyNode: true,
            nameBuffer: key,
          };
        }
        // folder node
        else {
          (currentNode[value] === undefined) && (currentNode[value] = {});
        }

        currentNode = currentNode[value];
      });
    });

    return this.formatTreeData(tree, '', openStatus, separator)
  },
  formatTreeData(tree, previousKey = '', openStatus = {}, separator = ':') {
    return Object.keys(tree).map(key => {
      let node = { name: key};

      if (!tree[key].keyNode && Object.keys(tree[key]).length > 0) {
        let tillNowKeyName = previousKey + key + separator;
        node.open     = !!openStatus[tillNowKeyName];
        node.children = this.formatTreeData(tree[key], tillNowKeyName, openStatus, separator);
        // keep folder node in top of the tree(not include the outest list)
        this.sortNodes(node.children);
        node.keyCount = node.children.reduce((a, b) => a + (b.keyCount || 0), 0);
        node.fullName = tillNowKeyName;
      }
      else {
        node.keyCount = 1;
        node.name = key.replace(/`k`$/, '');
        node.nameBuffer = tree[key].nameBuffer.toJSON();
      }

      return node;
    });
  },
  // nodes is reference
  sortNodes(nodes) {
    nodes.sort(function(a, b) {
      if (a.children && b.children) {
        return 0;
      }

      return a.children ? -1 : (b.children ? 1 : 0);
    });
  },
  getMp4Duration(url, options = {}) {
    const timeoutMs = (options && Number.isFinite(options.timeoutMs)) ? options.timeoutMs : 15000;

    return new Promise((resolve, reject) => {
      if (!url || typeof url !== 'string') {
        const error = new Error('Invalid URL');
        error.code = 'invalid_url';
        return reject(error);
      }

      if (typeof document === 'undefined') {
        const error = new Error('Media metadata API not available');
        error.code = 'unsupported';
        return reject(error);
      }

      const video = document.createElement('video');
      let settled = false;

      const finish = (result, error) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        video.removeEventListener('loadedmetadata', onLoadedMetadata);
        video.removeEventListener('durationchange', onDurationChange);
        video.removeEventListener('error', onError);
        video.pause();
        video.removeAttribute('src');
        try {
          video.load();
        } catch (e) {}

        if (error) {
          return reject(error);
        }

        return resolve(result);
      };

      const onLoadedMetadata = () => {
        const duration = video.duration;
        if (!Number.isFinite(duration) || duration <= 0) {
          const error = new Error('Invalid duration');
          error.code = 'invalid_duration';
          return finish(null, error);
        }
        return finish(duration, null);
      };

      const onDurationChange = () => {
        if (!Number.isFinite(video.duration) || video.duration <= 0) {
          return;
        }
        return onLoadedMetadata();
      };

      const onError = () => {
        const error = new Error('Failed to load media metadata');
        error.code = 'load_error';
        return finish(null, error);
      };

      const timer = setTimeout(() => {
        const error = new Error('Timeout while loading media metadata');
        error.code = 'timeout';
        return finish(null, error);
      }, timeoutMs);

      video.addEventListener('loadedmetadata', onLoadedMetadata);
      video.addEventListener('durationchange', onDurationChange);
      video.addEventListener('error', onError);
      video.preload = 'metadata';
      video.src = url;
      video.load();
    });
  },
  copyToClipboard(text) {
    const clipboard = require('electron').clipboard;
    clipboard.writeText(text ? text.toString() : '');
  },
};
