<?php
/**
 * Plugin Name:       basinmap.org map embeds
 * Plugin URI:        https://basinmap.org/embed.html
 * Description:       Puts basinmap.org freshwater fish maps on your pages: a block, the [basinmap] shortcode, and maps from pasted basinmap.org links.
 * Version:           1.4.0
 * Requires at least: 5.8
 * Requires PHP:      7.2
 * Author:            basinmap.org
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       basinmap-embed
 *
 * The map runs on basinmap.org inside an iframe; this plugin only writes that iframe and a credit line.
 * It stores nothing, sets no cookies and sends nothing anywhere.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'BASINMAP_EMBED_VERSION', '1.4.0' );

/** The only hosts a map may come from. */
function basinmap_embed_hosts() {
	return array( 'basinmap.org', 'www.basinmap.org', 'staging.basinmap.org' );
}

/**
 * Check a basinmap.org link and return it as the full-map address (https, no embed=1), or '' if it is not one.
 */
function basinmap_embed_clean_view( $view ) {
	$view = trim( (string) $view );
	if ( '' === $view ) {
		return 'https://basinmap.org/';
	}
	$parts = wp_parse_url( $view );
	if ( ! is_array( $parts ) || empty( $parts['host'] ) ) {
		return '';
	}
	$scheme = isset( $parts['scheme'] ) ? strtolower( $parts['scheme'] ) : '';
	$host   = strtolower( $parts['host'] );
	if ( 'https' !== $scheme || ! in_array( $host, basinmap_embed_hosts(), true ) || isset( $parts['port'] ) || isset( $parts['user'] ) ) {
		return '';
	}
	$path  = isset( $parts['path'] ) && '' !== $parts['path'] ? $parts['path'] : '/';
	$query = isset( $parts['query'] ) ? $parts['query'] : '';
	// Drop embed=1 (added back for the frame) and tour=1 (a tour does not belong in a small frame).
	$kept = array();
	foreach ( explode( '&', $query ) as $pair ) {
		if ( '' === $pair || 0 === strpos( $pair, 'embed=' ) || 'embed' === $pair || 0 === strpos( $pair, 'tour=' ) ) {
			continue;
		}
		$kept[] = $pair;
	}
	$url = 'https://' . $host . $path . ( $kept ? '?' . implode( '&', $kept ) : '' );
	if ( isset( $parts['fragment'] ) && '' !== $parts['fragment'] ) {
		$url .= '#' . $parts['fragment'];
	}
	return $url;
}

/** A scientific or common name for species=, genus= or family=: letters, spaces, hyphens, dots; '' otherwise. */
function basinmap_embed_taxon_name( $raw ) {
	$name = trim( preg_replace( '/\s+/u', ' ', wp_strip_all_tags( (string) $raw ) ) );
	if ( '' === $name || strlen( $name ) > 80 || ! preg_match( "/^[\\p{L}][\\p{L} .'-]*$/u", $name ) ) {
		return '';
	}
	return $name;
}

/** Set one query parameter (replacing it if present), keeping any #fragment. */
function basinmap_embed_with_param( $url, $key, $value ) {
	$hash = '';
	$pos  = strpos( $url, '#' );
	if ( false !== $pos ) {
		$hash = substr( $url, $pos );
		$url  = substr( $url, 0, $pos );
	}
	$q    = strpos( $url, '?' );
	$base = false === $q ? $url : substr( $url, 0, $q );
	$kept = array();
	if ( false !== $q ) {
		foreach ( explode( '&', substr( $url, $q + 1 ) ) as $pair ) {
			if ( '' !== $pair && 0 !== strpos( $pair, $key . '=' ) ) {
				$kept[] = $pair;
			}
		}
	}
	$kept[] = rawurlencode( $key ) . '=' . rawurlencode( $value );
	return $base . '?' . implode( '&', $kept ) . $hash;
}

/** The address the frame loads: the full-map address with embed=1 before any #fragment. */
function basinmap_embed_frame_url( $full ) {
	$hash = '';
	$pos  = strpos( $full, '#' );
	if ( false !== $pos ) {
		$hash = substr( $full, $pos );
		$full = substr( $full, 0, $pos );
	}
	return $full . ( false === strpos( $full, '?' ) ? '?' : '&' ) . 'embed=1' . $hash;
}

/**
 * 1.4.0: the picture shown behind the frame while the map loads: the map's own preview picture on
 * data.basinmap.org (the whole map, chosen by the link's dataset=, else the killifish map). An embedded map stays
 * see-through until it has drawn, so the picture and a "Loading the map…" label show through, then the map covers them.
 */
function basinmap_embed_preview_url( $full ) {
	$id    = 'default';
	$query = (string) wp_parse_url( $full, PHP_URL_QUERY );
	foreach ( explode( '&', $query ) as $pair ) {
		if ( 0 === strpos( $pair, 'dataset=' ) ) {
			$v = strtolower( rawurldecode( substr( $pair, 8 ) ) );
			if ( preg_match( '/^[a-z0-9][a-z0-9_-]{0,47}$/', $v ) ) {
				$id = $v;
			}
		}
	}
	return 'https://data.basinmap.org/releases/previews/' . $id . '.png';
}

/** The box's background and the loading label behind the frame (1.4.0). */
function basinmap_embed_loading( $full ) {
	return array(
		'background:#e3ebf1 url(' . esc_url( basinmap_embed_preview_url( $full ) ) . ') center/cover no-repeat;',
		'<span class="basinmap-embed-loading" aria-hidden="true" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);'
			. 'background:rgba(255,255,255,0.92);color:#1f2937;padding:0.35em 0.8em;border-radius:4px;font-size:0.9em;white-space:nowrap">'
			. esc_html__( 'Loading the map…', 'basinmap-embed' ) . '</span>',
	);
}

/** Heights the map site offers; anything else is clamped into 300–1200. */
function basinmap_embed_height( $height ) {
	$h = absint( $height );
	if ( $h < 1 ) {
		return 500;
	}
	return max( 300, min( 1200, $h ) );
}

/**
 * Write the map: a frame (responsive or fixed) and a credit line linking to the full map.
 *
 * @param array $atts view, layout (responsive|fixed), height, title, align, resizable (1.3.0).
 */
function basinmap_embed_render( $atts ) {
	$atts = shortcode_atts(
		array(
			'view'   => '',
			'layout' => '',
			'height' => '',
			'title'  => '',
			'align'  => '',
			'colour'  => '',
			'color'   => '',
			'dataset' => '',
			'species' => '',
			'genus'   => '',
			'family'  => '',
			'resizable' => '',
		),
		is_array( $atts ) ? $atts : array(),
		'basinmap'
	);

	$full = basinmap_embed_clean_view( $atts['view'] );
	if ( '' === $full ) {
		if ( current_user_can( 'edit_posts' ) ) {
			return '<p class="basinmap-embed-error">' . esc_html__( 'basinmap.org map: the link must start with https://basinmap.org/', 'basinmap-embed' ) . '</p>';
		}
		return '';
	}

	// dataset="cichlidae": which map (an id from the map's dataset menu).
	$dataset = strtolower( trim( (string) $atts['dataset'] ) );
	if ( '' !== $dataset && preg_match( '/^[a-z0-9][a-z0-9_-]{0,47}$/', $dataset ) ) {
		$full = basinmap_embed_with_param( $full, 'dataset', $dataset );
	}
	// species / genus / family="Name": show only that group (as the map's own search does).
	foreach ( array( 'species', 'genus', 'family' ) as $kind ) {
		$name = basinmap_embed_taxon_name( $atts[ $kind ] );
		if ( '' !== $name ) {
			$full = basinmap_embed_with_param( $full, 'taxon', $kind . ':' . $name );
			break;
		}
	}

	// colour="family|genus|one": how record dots are coloured (overrides any dc= in the link).
	$colour = strtolower( trim( (string) ( '' !== (string) $atts['colour'] ? $atts['colour'] : $atts['color'] ) ) );
	if ( in_array( $colour, array( 'one', 'family', 'genus' ), true ) ) {
		$full = basinmap_embed_with_param( $full, 'dc', $colour );
	}

	// A height without a layout means fixed (the shortcode the share dialog writes); otherwise responsive.
	$layout = strtolower( (string) $atts['layout'] );
	if ( 'fixed' !== $layout && 'responsive' !== $layout ) {
		$layout = '' !== (string) $atts['height'] ? 'fixed' : 'responsive';
	}
	$title = trim( wp_strip_all_tags( (string) $atts['title'] ) );
	if ( '' === $title ) {
		$title = __( 'Freshwater fish map', 'basinmap-embed' );
	}
	$frame_title = sprintf( /* translators: %s: map title */ __( '%s, basinmap.org', 'basinmap-embed' ), $title );
	$src         = basinmap_embed_frame_url( $full );

	$frame_attrs = 'src="' . esc_url( $src ) . '" title="' . esc_attr( $frame_title ) . '" loading="lazy"'
		. ' referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen; clipboard-write" allowfullscreen';
	list( $bg, $label ) = basinmap_embed_loading( $full ); // 1.4.0: a picture of the map while it loads
	$over               = 'z-index:1;background:transparent;color-scheme:normal;'; // the frame sits over the picture

	// resizable="1" (1.3.0): handles on the bottom, right and corner let the reader change the map's size; the
	// size is remembered in that browser (resize.js). Without JavaScript the map is the same, just not resizable.
	$resizable = in_array( strtolower( trim( (string) $atts['resizable'] ) ), array( '1', 'true', 'yes', 'on' ), true );
	if ( $resizable ) {
		if ( function_exists( 'wp_enqueue_script' ) ) {
			wp_enqueue_script( 'basinmap-embed-resize' );
		}
		$h     = 'fixed' === $layout ? basinmap_embed_height( $atts['height'] ) : 0;
		$size  = $h ? 'height:' . $h . 'px' : 'aspect-ratio:16/10;min-height:400px';
		$frame = '<div class="basinmap-embed-box basinmap-embed-resizable" data-basinmap-resize="1"' . ( $h ? ' data-basinmap-height="' . $h . '"' : '' )
			. ' style="position:relative;width:100%;max-width:100%;' . $size . ';' . $bg . '">' . $label
			. '<iframe ' . $frame_attrs . ' style="position:absolute;inset:0;width:100%;height:100%;border:0;' . $over . '"></iframe></div>';
	} elseif ( 'fixed' === $layout ) {
		$frame = '<div class="basinmap-embed-box" style="position:relative;' . $bg . '">' . $label
			. '<iframe ' . $frame_attrs . ' width="100%" height="' . basinmap_embed_height( $atts['height'] ) . '"'
			. ' style="position:relative;display:block;border:0;width:100%;max-width:100%;' . $over . '"></iframe></div>';
	} else {
		$frame = '<div class="basinmap-embed-box" style="position:relative;width:100%;aspect-ratio:16/10;min-height:400px;' . $bg . '">' . $label
			. '<iframe ' . $frame_attrs . ' style="position:absolute;inset:0;width:100%;height:100%;border:0;' . $over . '"></iframe></div>';
	}

	$align = in_array( $atts['align'], array( 'wide', 'full' ), true ) ? ' align' . $atts['align'] : '';
	$credit = sprintf(
		/* translators: 1: link to the full map, 2: link to GBIF */
		__( '%1$s on basinmap.org. Occurrence data from %2$s.', 'basinmap-embed' ),
		'<a href="' . esc_url( $full ) . '" target="_blank" rel="noopener">' . esc_html( $title ) . '</a>',
		'<a href="https://www.gbif.org/" target="_blank" rel="noopener">GBIF.org</a>'
	);

	return '<figure class="basinmap-embed wp-block-basinmap-map' . esc_attr( $align ) . '" style="margin:1.5em 0">'
		. $frame
		. '<figcaption style="font-size:0.85em;margin-top:0.4em">' . $credit . '</figcaption></figure>';
}

/** [basinmap view="https://basinmap.org/?..." layout="responsive" height="500" title="..."] */
function basinmap_embed_shortcode( $atts ) {
	return basinmap_embed_render( $atts );
}
add_shortcode( 'basinmap', 'basinmap_embed_shortcode' );

/** A basinmap.org link pasted on a line of its own becomes a map (as YouTube links become videos). */
function basinmap_embed_handler( $matches, $attr, $url, $rawattr ) {
	unset( $matches, $attr, $rawattr );
	return basinmap_embed_render( array( 'view' => $url ) );
}

function basinmap_embed_register() {
	wp_embed_register_handler(
		'basinmap',
		'#^https://(www\.|staging\.)?basinmap\.org/[^\s]*$#i',
		'basinmap_embed_handler'
	);

	wp_register_script( 'basinmap-embed-resize', plugins_url( 'resize.js', __FILE__ ), array(), BASINMAP_EMBED_VERSION, true );

	wp_register_script(
		'basinmap-embed-block',
		plugins_url( 'block.js', __FILE__ ),
		array( 'wp-blocks', 'wp-element', 'wp-components', 'wp-block-editor', 'wp-i18n', 'wp-server-side-render' ),
		BASINMAP_EMBED_VERSION,
		true
	);

	register_block_type(
		'basinmap/map',
		array(
			'api_version'     => 2,
			'editor_script'   => 'basinmap-embed-block',
			'render_callback' => 'basinmap_embed_block_render',
			'supports'        => array( 'align' => array( 'wide', 'full' ) ),
			'attributes'      => array(
				'view'   => array( 'type' => 'string', 'default' => '' ),
				'layout' => array( 'type' => 'string', 'default' => 'responsive' ),
				'height' => array( 'type' => 'number', 'default' => 500 ),
				'title'  => array( 'type' => 'string', 'default' => '' ),
				'align'  => array( 'type' => 'string', 'default' => '' ),
				'colour' => array( 'type' => 'string', 'default' => '' ),
				'taxonKind' => array( 'type' => 'string', 'default' => 'genus' ),
				'taxonName' => array( 'type' => 'string', 'default' => '' ),
				'resizable' => array( 'type' => 'boolean', 'default' => false ),
			),
		)
	);
}
add_action( 'init', 'basinmap_embed_register' );

function basinmap_embed_block_render( $attributes ) {
	$a = is_array( $attributes ) ? $attributes : array();
	if ( empty( $a['view'] ) && empty( $a['taxonName'] ) ) {
		return '';
	}
	return basinmap_embed_render(
		array(
			'view'   => isset( $a['view'] ) ? $a['view'] : '',
			'layout' => isset( $a['layout'] ) ? $a['layout'] : 'responsive',
			'height' => isset( $a['height'] ) ? $a['height'] : 500,
			'title'  => isset( $a['title'] ) ? $a['title'] : '',
			'align'  => isset( $a['align'] ) ? $a['align'] : '',
			'colour' => isset( $a['colour'] ) ? $a['colour'] : '',
			'resizable' => ! empty( $a['resizable'] ) ? '1' : '',
			( isset( $a['taxonKind'] ) && in_array( $a['taxonKind'], array( 'species', 'genus', 'family' ), true ) ? $a['taxonKind'] : 'genus' )
				=> isset( $a['taxonName'] ) ? $a['taxonName'] : '',
		)
	);
}
