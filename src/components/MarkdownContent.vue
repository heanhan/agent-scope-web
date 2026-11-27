<script setup lang="ts">
import { computed } from 'vue';
import DOMPurify from 'dompurify';
import { marked } from 'marked';

const props = defineProps<{
  content: string;
}>();

const renderedHtml = computed(() => {
  const markdown = props.content.trim() || '暂无回答内容。';
  const html = marked.parse(markdown, { async: false }) as string;
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true }
  });
});
</script>

<template>
  <div class="markdown-body" v-html="renderedHtml" />
</template>
