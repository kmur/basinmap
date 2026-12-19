/* basinmap.org map block. Plain script, no build step: the editor shows the map as the site will. */
( function ( wp ) {
	var el = wp.element.createElement;
	var __ = wp.i18n.__;
	var InspectorControls = wp.blockEditor.InspectorControls;
	var useBlockProps = wp.blockEditor.useBlockProps;
	var c = wp.components;
	var ServerSideRender = wp.serverSideRender;
	var LINK = /^https:\/\/(www\.|staging\.)?basinmap\.org\//i;

	wp.blocks.registerBlockType( 'basinmap/map', {
		apiVersion: 2,
		title: __( 'basinmap.org map', 'basinmap-embed' ),
		description: __( 'A freshwater fish map from basinmap.org. Open the map, choose the view, then use Share → Copy link.', 'basinmap-embed' ),
		icon: 'location-alt',
		category: 'embed',
		keywords: [ 'map', 'fish', 'gbif', 'basin' ],
		supports: { align: [ 'wide', 'full' ] },
		attributes: {
			view: { type: 'string', default: '' },
			layout: { type: 'string', default: 'responsive' },
			height: { type: 'number', default: 500 },
			title: { type: 'string', default: '' },
			align: { type: 'string', default: '' },
			colour: { type: 'string', default: '' },
			taxonKind: { type: 'string', default: 'genus' },
			taxonName: { type: 'string', default: '' },
			resizable: { type: 'boolean', default: false }
		},
		edit: function ( props ) {
			var a = props.attributes;
			var set = props.setAttributes;
			var blockProps = useBlockProps();
			var ok = LINK.test( a.view || '' ) || Boolean( ( a.taxonName || '' ).trim() );
			var linkField = el( c.TextControl, {
				label: __( 'Map link', 'basinmap-embed' ),
				help: __( 'Paste a link from Share → Copy link on basinmap.org.', 'basinmap-embed' ),
				value: a.view,
				placeholder: 'https://basinmap.org/?d=…',
				onChange: function ( v ) { set( { view: ( v || '' ).trim() } ); }
			} );
			var settings = el( InspectorControls, {},
				el( c.PanelBody, { title: __( 'Map', 'basinmap-embed' ), initialOpen: true },
					linkField,
					el( c.TextControl, {
						label: __( 'Title (for the credit line and screen readers)', 'basinmap-embed' ),
						value: a.title,
						onChange: function ( v ) { set( { title: v } ); }
					} ),
					el( c.SelectControl, {
						label: __( 'Size', 'basinmap-embed' ),
						value: a.layout,
						options: [
							{ label: __( 'Fill the width (adjusts to phones)', 'basinmap-embed' ), value: 'responsive' },
							{ label: __( 'Fixed height', 'basinmap-embed' ), value: 'fixed' }
						],
						onChange: function ( v ) { set( { layout: v } ); }
					} ),
					el( c.SelectControl, {
						label: __( 'Show only', 'basinmap-embed' ),
						value: a.taxonKind,
						options: [
							{ label: __( 'Genus', 'basinmap-embed' ), value: 'genus' },
							{ label: __( 'Species', 'basinmap-embed' ), value: 'species' },
							{ label: __( 'Family', 'basinmap-embed' ), value: 'family' }
						],
						onChange: function ( v ) { set( { taxonKind: v } ); }
					} ),
					el( c.TextControl, {
						label: __( 'Name (leave empty for every species)', 'basinmap-embed' ),
						help: __( 'For example Fundulopanchax, or Aphyosemion australe.', 'basinmap-embed' ),
						value: a.taxonName,
						onChange: function ( v ) { set( { taxonName: v } ); }
					} ),
					el( c.SelectControl, {
						label: __( 'Colour dots by', 'basinmap-embed' ),
						value: a.colour,
						options: [
							{ label: __( 'As in the link (the map\'s default)', 'basinmap-embed' ), value: '' },
							{ label: __( 'Family', 'basinmap-embed' ), value: 'family' },
							{ label: __( 'Genus', 'basinmap-embed' ), value: 'genus' },
							{ label: __( 'One colour', 'basinmap-embed' ), value: 'one' }
						],
						onChange: function ( v ) { set( { colour: v } ); }
					} ),
					el( c.ToggleControl, {
						label: __( 'Readers can resize the map', 'basinmap-embed' ),
						help: __( 'Handles on the bottom, right and corner; the size is remembered in their browser.', 'basinmap-embed' ),
						checked: Boolean( a.resizable ),
						onChange: function ( v ) { set( { resizable: Boolean( v ) } ); }
					} ),
					a.layout === 'fixed' ? el( c.RangeControl, {
						label: __( 'Height (pixels)', 'basinmap-embed' ),
						value: a.height, min: 300, max: 1200, step: 50,
						onChange: function ( v ) { set( { height: v || 500 } ); }
					} ) : null
				)
			);
			if ( ! ok ) {
				return el( 'div', blockProps, settings,
					el( c.Placeholder, {
						icon: 'location-alt',
						label: __( 'basinmap.org map', 'basinmap-embed' ),
						instructions: __( 'Open basinmap.org, choose the map and view, press Share → Copy link, and paste it here.', 'basinmap-embed' )
					}, linkField )
				);
			}
			return el( 'div', blockProps, settings,
				el( ServerSideRender, { block: 'basinmap/map', attributes: a } ) );
		},
		save: function () { return null; }
	} );
} )( window.wp );
