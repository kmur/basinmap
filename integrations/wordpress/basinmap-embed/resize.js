/**
 * basinmap.org map embeds: resizable maps (resizable="1").
 *
 * Handles on the bottom edge (height), the right edge (width) and the corner (both) of the box around the map's
 * frame. While dragging, a see-through shield covers the frame: a frame swallows mouse and touch moves, which
 * otherwise stop a drag as soon as the pointer crosses the map. The map inside fits itself to the new box.
 * Each handle also works from the keyboard (arrow keys, 20 px a step). The size is remembered in this browser for
 * this page and map (localStorage), and "Reset size" in each handle's title is a double-click.
 */
(function () {
	'use strict';
	var MIN_W = 280;
	var MIN_H = 300;
	var MAX_H = 1600;
	var STEP = 20;

	function storeKey(box) {
		var frame = box.querySelector('iframe');
		return 'basinmap-size:' + location.pathname + ':' + (frame ? frame.getAttribute('src') : '');
	}

	function load(box) {
		try {
			var v = JSON.parse(window.localStorage.getItem(storeKey(box)) || 'null');
			return v && typeof v === 'object' ? v : null;
		} catch (e) {
			return null;
		}
	}

	function save(box, size) {
		try {
			if (size) window.localStorage.setItem(storeKey(box), JSON.stringify(size));
			else window.localStorage.removeItem(storeKey(box));
		} catch (e) { /* private browsing: not remembered */ }
	}

	function widest(box) {
		var p = box.parentElement;
		return p ? p.clientWidth : window.innerWidth;
	}

	/** Set the box to w by h pixels (either may be null: unchanged), within the limits. */
	function apply(box, w, h) {
		var out = {};
		if (typeof w === 'number' && isFinite(w)) {
			out.w = Math.round(Math.max(Math.min(MIN_W, widest(box)), Math.min(widest(box), w)));
			box.style.width = out.w + 'px';
		}
		if (typeof h === 'number' && isFinite(h)) {
			out.h = Math.round(Math.max(MIN_H, Math.min(MAX_H, h)));
			box.style.height = out.h + 'px';
			box.style.aspectRatio = 'auto';
			box.style.minHeight = '0';
		}
		return out;
	}

	function reset(box) {
		box.setAttribute('style', box.getAttribute('data-basinmap-style') || '');
		save(box, null);
	}

	var HANDLES = [
		{ dir: 's', label: 'Drag to change the map\u2019s height', css: 'left:0;right:18px;bottom:-7px;height:14px;cursor:ns-resize' },
		{ dir: 'e', label: 'Drag to change the map\u2019s width', css: 'top:0;bottom:18px;right:-7px;width:14px;cursor:ew-resize' },
		{ dir: 'se', label: 'Drag to change the map\u2019s size', css: 'right:-7px;bottom:-7px;width:22px;height:22px;cursor:nwse-resize' }
	];

	function setup(box) {
		if (box.getAttribute('data-basinmap-ready')) return;
		box.setAttribute('data-basinmap-ready', '1');
		box.setAttribute('data-basinmap-style', box.getAttribute('style') || ''); // the size as the page set it, for reset
		var saved = load(box);
		if (saved) apply(box, saved.w, saved.h);

		var shield = document.createElement('div');
		shield.setAttribute('aria-hidden', 'true');
		shield.style.cssText = 'position:absolute;inset:0;z-index:3;display:none;background:transparent';
		box.appendChild(shield);

		HANDLES.forEach(function (h) {
			var el = document.createElement('button');
			el.type = 'button';
			el.className = 'basinmap-resize-handle basinmap-resize-' + h.dir;
			el.setAttribute('aria-label', h.label + ' (arrow keys; double-click to reset)');
			el.title = h.label + ' (double-click to reset)';
			el.style.cssText = 'position:absolute;z-index:4;padding:0;margin:0;border:0;background:transparent;touch-action:none;' + h.css;
			box.appendChild(el);

			var start = null;
			el.addEventListener('pointerdown', function (e) {
				if (e.button !== undefined && e.button !== 0) return;
				var r = box.getBoundingClientRect();
				start = { x: e.clientX, y: e.clientY, w: r.width, h: r.height, id: e.pointerId };
				shield.style.display = 'block';
				shield.style.cursor = getComputedStyle(el).cursor;
				box.classList.add('basinmap-resizing');
				try { el.setPointerCapture(e.pointerId); } catch (err) { /* older browsers: the shield still works */ }
				e.preventDefault();
			});
			el.addEventListener('pointermove', function (e) {
				if (!start || e.pointerId !== start.id) return;
				apply(box, h.dir !== 's' ? start.w + (e.clientX - start.x) : null, h.dir !== 'e' ? start.h + (e.clientY - start.y) : null);
			});
			var end = function (e) {
				if (!start || (e && e.pointerId !== start.id)) return;
				start = null;
				shield.style.display = 'none';
				box.classList.remove('basinmap-resizing');
				var r = box.getBoundingClientRect();
				save(box, { w: Math.round(r.width) < widest(box) ? Math.round(r.width) : null, h: Math.round(r.height) });
			};
			el.addEventListener('pointerup', end);
			el.addEventListener('pointercancel', end);
			el.addEventListener('dblclick', function () { reset(box); });
			el.addEventListener('keydown', function (e) {
				var r = box.getBoundingClientRect();
				var dw = 0, dh = 0;
				if (e.key === 'ArrowRight') dw = STEP; else if (e.key === 'ArrowLeft') dw = -STEP;
				else if (e.key === 'ArrowDown') dh = STEP; else if (e.key === 'ArrowUp') dh = -STEP;
				else return;
				e.preventDefault();
				apply(box, h.dir !== 's' && dw ? r.width + dw : null, h.dir !== 'e' && dh ? r.height + dh : null);
				var r2 = box.getBoundingClientRect();
				save(box, { w: Math.round(r2.width) < widest(box) ? Math.round(r2.width) : null, h: Math.round(r2.height) });
			});
		});
	}

	function addStyles() {
		if (document.getElementById('basinmap-resize-css')) return;
		var st = document.createElement('style');
		st.id = 'basinmap-resize-css';
		st.textContent = '.basinmap-resize-se::after{content:"";position:absolute;right:8px;bottom:8px;width:9px;height:9px;'
			+ 'border-right:2px solid #64748b;border-bottom:2px solid #64748b}'
			+ '.basinmap-resize-handle:hover,.basinmap-resize-handle:focus-visible{background:rgba(11,95,138,.22)!important;outline:none}'
			+ '.basinmap-resizing{user-select:none}';
		document.head.appendChild(st);
	}

	function setupAll() {
		var boxes = document.querySelectorAll('[data-basinmap-resize]');
		if (boxes.length) addStyles();
		for (var i = 0; i < boxes.length; i++) setup(boxes[i]);
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupAll);
	else setupAll();
})();
