import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BLOCK_TYPES, sanitizeBlocks } from './blocks.js';

test('accepts a table nested inside a columns block', () => {
  const table = {
    id: 'table-1',
    type: 'table',
    props: {
      headers: ['Encabezado'],
      rows: [[{ id: 'cell-1', text: 'Contenido', blocks: [] }]],
    },
  };
  const blocks = [{
    id: 'columns-1',
    type: 'columns',
    props: {
      columns: [{ id: 'column-1', span: 12, blocks: [table] }],
    },
  }];

  assert.ok(BLOCK_TYPES.includes('table'));
  assert.equal(sanitizeBlocks(blocks)[0].props.columns[0].blocks[0].type, 'table');
});

test('sanitizes new landing-page block options and contact links', () => {
  const [button, slider, divider, actions, text, image] = sanitizeBlocks([
    {
      id: 'button-1',
      type: 'button',
      props: {
        iconName: 'star',
        iconUrl: 'javascript:alert(1)',
        verticalAlign: 'center',
        borderWidth: 12,
        borderColor: '#3b82f6',
        hoverBackgroundColor: 'red',
        hoverTextColor: '#ffffff',
      },
    },
    {
      id: 'slider-1',
      type: 'slider',
      props: {
        overlayFontFamily: 'not-a-font',
        overlayHeadingSize: 100,
        overlayBodyAnimation: 'not-an-animation',
        items: [
          { id: 'slide-1', url: '/slide-1.jpg', imagePosition: 'center top' },
          { id: 'slide-2', url: '/slide-2.jpg', imagePosition: 'left bottom' },
        ],
      },
    },
    {
      id: 'divider-1',
      type: 'divider',
      props: { design: 'wave', style: 'url(javascript:alert(1))', width: 120, thickness: 20 },
    },
    {
      id: 'actions-1',
      type: 'floatingActions',
      props: {
        position: 'custom',
        customXPercent: 120,
        customYPercent: 0,
        items: [
          {
            id: 'whatsapp-1',
            type: 'whatsapp',
            value: '+1 (415) 555-0100',
            icon: 'chat',
            backgroundColor: '#25D366',
          },
          {
            id: 'social-1',
            type: 'instagram',
            value: 'javascript:alert(1)',
            backgroundColor: 'red',
          },
        ],
      },
    },
    {
      id: 'text-1',
      type: 'text',
      props: { fontFamily: 'custom:123e4567-e89b-12d3-a456-426614174000' },
    },
    {
      id: 'image-1',
      type: 'image',
      props: { widthMode: 'pixels', widthPx: 5000 },
    },
  ]);

  assert.equal(button.props.iconName, 'star');
  assert.equal(button.props.iconUrl, '');
  assert.equal(button.props.verticalAlign, 'center');
  assert.equal(button.props.borderWidth, 8);
  assert.equal(button.props.borderColor, '#3b82f6');
  assert.equal(button.props.hoverBackgroundColor, '');
  assert.equal(button.props.hoverTextColor, '#ffffff');
  assert.equal(slider.props.overlayFontFamily, 'system');
  assert.equal(slider.props.overlayHeadingSize, 64);
  assert.equal(slider.props.overlayBodyAnimation, 'none');
  assert.equal(slider.props.items[0].imagePosition, 'center top');
  assert.equal(slider.props.items[1].imagePosition, 'center center');
  assert.equal(divider.props.style, 'solid');
  assert.equal(divider.props.design, 'wave');
  assert.equal(divider.props.width, 100);
  assert.equal(divider.props.thickness, 12);
  assert.equal(actions.props.items[0].value, '14155550100');
  assert.equal(actions.props.items[0].icon, 'chat');
  assert.equal(actions.props.items[0].backgroundColor, '#25D366');
  assert.equal(actions.props.items[1].value, '');
  assert.equal(actions.props.items[1].backgroundColor, '');
  assert.equal(actions.props.position, 'custom');
  assert.equal(actions.props.customXPercent, 98);
  assert.equal(actions.props.customYPercent, 2);
  assert.equal(text.props.fontFamily, 'custom:123e4567-e89b-12d3-a456-426614174000');
  assert.equal(image.props.widthMode, 'pixels');
  assert.equal(image.props.widthPx, 3000);
});
