<template>
  <el-dialog :title="$t('message.mp4_duration')" :visible.sync="visible" width="520px" append-to-body @closed="resetState">
    <el-form label-position="top" size="mini" @submit.native.prevent>
      <el-form-item :label="$t('message.mp4_url')">
        <el-input
          ref="urlInput"
          v-model.trim="url"
          :placeholder="$t('message.mp4_url_placeholder')"
          :disabled="loading"
          @keyup.enter.native="fetchDuration">
        </el-input>
      </el-form-item>
    </el-form>

    <div class="mp4-duration-result">
      <el-alert
        v-if="error"
        type="error"
        :title="error"
        :closable="false"
        show-icon>
      </el-alert>
      <el-alert
        v-else-if="loading"
        type="info"
        :title="$t('message.mp4_loading')"
        :closable="false"
        show-icon>
      </el-alert>
      <el-alert
        v-else-if="durationSeconds !== null"
        type="success"
        :title="durationTitle"
        :description="durationDescription"
        :closable="false"
        show-icon>
      </el-alert>
    </div>

    <div slot="footer" class="dialog-footer">
      <el-button @click="clearAll">{{ $t('message.clean_up') }}</el-button>
      <el-button type="primary" :loading="loading" @click="fetchDuration">{{ $t('message.get_duration') }}</el-button>
    </div>
  </el-dialog>
</template>

<script type="text/javascript">
export default {
  data() {
    return {
      visible: false,
      url: '',
      durationSeconds: null,
      loading: false,
      error: '',
      requestId: 0,
    };
  },
  computed: {
    durationTitle() {
      if (this.durationSeconds === null) {
        return '';
      }
      return this.$t('message.duration_result', {
        duration: this.formatDuration(this.durationSeconds),
      });
    },
    durationDescription() {
      if (this.durationSeconds === null) {
        return '';
      }
      return this.$t('message.duration_seconds', {
        seconds: this.durationSeconds.toFixed(3),
      });
    },
  },
  watch: {
    url() {
      this.resetState(false);
    },
  },
  methods: {
    show() {
      this.visible = true;
      this.$nextTick(() => {
        this.$refs.urlInput && this.$refs.urlInput.focus();
      });
    },
    resetState(clearUrl = false) {
      this.requestId += 1;
      this.loading = false;
      this.error = '';
      this.durationSeconds = null;
      clearUrl && (this.url = '');
    },
    clearAll() {
      this.resetState(true);
    },
    isValidUrl(url) {
      try {
        const parsed = new URL(url);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch (e) {
        return false;
      }
    },
    resolveErrorMessage(error) {
      if (!error) {
        return this.$t('message.mp4_duration_failed');
      }

      switch (error.code) {
        case 'invalid_url':
          return this.$t('message.mp4_url_invalid');
        case 'timeout':
          return this.$t('message.mp4_duration_timeout');
        case 'invalid_duration':
          return this.$t('message.mp4_duration_invalid');
        case 'load_error':
        case 'unsupported':
        default:
          return this.$t('message.mp4_duration_failed');
      }
    },
    fetchDuration() {
      const url = (this.url || '').trim();

      if (!this.isValidUrl(url)) {
        this.error = this.$t('message.mp4_url_invalid');
        return;
      }

      const requestId = ++this.requestId;
      this.loading = true;
      this.error = '';
      this.durationSeconds = null;

      this.$util.getMp4Duration(url).then(duration => {
        if (requestId !== this.requestId) {
          return;
        }
        this.durationSeconds = duration;
      }).catch(error => {
        if (requestId !== this.requestId) {
          return;
        }
        this.error = this.resolveErrorMessage(error);
      }).finally(() => {
        if (requestId !== this.requestId) {
          return;
        }
        this.loading = false;
      });
    },
    formatDuration(seconds) {
      if (!Number.isFinite(seconds)) {
        return '--:--';
      }
      const totalMs = Math.round(seconds * 1000);
      const ms = totalMs % 1000;
      const totalSeconds = Math.floor(totalMs / 1000);
      const secs = totalSeconds % 60;
      const totalMinutes = Math.floor(totalSeconds / 60);
      const mins = totalMinutes % 60;
      const hours = Math.floor(totalMinutes / 60);
      const pad2 = value => value.toString().padStart(2, '0');
      const base = hours > 0 ? `${hours}:${pad2(mins)}:${pad2(secs)}` : `${mins}:${pad2(secs)}`;
      return ms ? `${base}.${ms.toString().padStart(3, '0')}` : base;
    },
  },
};
</script>

<style type="text/css">
  .mp4-duration-result {
    min-height: 52px;
  }
  .mp4-duration-result .el-alert {
    margin-bottom: 8px;
  }
</style>
