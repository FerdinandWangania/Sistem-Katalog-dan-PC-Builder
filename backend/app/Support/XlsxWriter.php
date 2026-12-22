<?php

namespace App\Support;

use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;
use ZipArchive;

/**
 * Penulis XLSX minimal tanpa dependensi eksternal (satu worksheet per file)
 * dengan layout laporan seragam: kop toko, judul, periode, info cetak, tabel,
 * baris total, catatan, tanda tangan, dan footer.
 *
 * Sel teks memakai inline string, angka disimpan sebagai angka asli agar bisa
 * dihitung di Excel, dan tanggal memakai serial tanggal Excel.
 */
final class XlsxWriter
{
    private const STYLE_STORE_NAME = 1;

    private const STYLE_META = 2;

    private const STYLE_REPORT_TITLE = 3;

    private const STYLE_PERIOD = 4;

    private const STYLE_HEADER_LEFT = 5;

    private const STYLE_HEADER_RIGHT = 6;

    private const STYLE_TEXT = 7;

    private const STYLE_CURRENCY = 8;

    private const STYLE_INTEGER = 9;

    private const STYLE_PERCENT = 10;

    private const STYLE_DATE = 11;

    private const STYLE_TOTAL_TEXT = 12;

    private const STYLE_TOTAL_CURRENCY = 13;

    private const STYLE_TOTAL_INTEGER = 14;

    private const STYLE_TOTAL_PERCENT = 15;

    private const STYLE_SIGNATURE_LABEL = 16;

    private const STYLE_SIGNATURE_NAME = 17;

    /** @var array<string, int> */
    private const DATA_STYLES = [
        'text' => self::STYLE_TEXT,
        'currency' => self::STYLE_CURRENCY,
        'integer' => self::STYLE_INTEGER,
        'percent' => self::STYLE_PERCENT,
        'date' => self::STYLE_DATE,
    ];

    /** @var array<string, int> */
    private const TOTAL_STYLES = [
        'text' => self::STYLE_TOTAL_TEXT,
        'currency' => self::STYLE_TOTAL_CURRENCY,
        'integer' => self::STYLE_TOTAL_INTEGER,
        'percent' => self::STYLE_TOTAL_PERCENT,
        'date' => self::STYLE_TOTAL_TEXT,
    ];

    /**
     * @param  array{
     *     sheet: string,
     *     logo_path?: string|null,
     *     store_name: string,
     *     store_contact?: string,
     *     title: string,
     *     period: string,
     *     printed_by: string,
     *     printed_at: string,
     *     meta?: string,
     *     columns: list<array{header: string, width?: int|float, type?: string}>,
     *     rows: list<list<mixed>>,
     *     totals?: list<mixed>|null,
     *     notes?: list<string>,
     *     signature?: array{label: string, name: string, role?: string}|null,
     *     footer?: string
     * }  $document
     */
    public static function buildReport(array $document): string
    {
        if (($document['columns'] ?? []) === []) {
            throw new RuntimeException('XLSX membutuhkan minimal satu kolom.');
        }

        $logoPath = $document['logo_path'] ?? null;
        $logoBinary = null;
        $logoWidthEmu = 0;
        $logoHeightEmu = 0;

        if (is_string($logoPath) && $logoPath !== '' && is_file($logoPath) && is_readable($logoPath)) {
            $binary = file_get_contents($logoPath);
            $info = @getimagesize($logoPath);

            if (is_string($binary) && $binary !== '' && is_array($info) && ($info[0] ?? 0) > 0 && ($info[1] ?? 0) > 0) {
                $logoBinary = $binary;
                $logoHeightEmu = 32 * 9525;
                $logoWidthEmu = (int) round(32 * ($info[0] / $info[1]) * 9525);
            }
        }

        $hasLogo = $logoBinary !== null;
        $sheetXml = self::worksheetXml($document, $hasLogo);
        $zipPath = tempnam(sys_get_temp_dir(), 'bw-xlsx-');

        if ($zipPath === false) {
            throw new RuntimeException('Tidak bisa membuat file sementara untuk XLSX.');
        }

        $zip = new ZipArchive;

        if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            @unlink($zipPath);

            throw new RuntimeException('Tidak bisa membuka arsip XLSX.');
        }

        $zip->addFromString('[Content_Types].xml', self::contentTypesXml($hasLogo));
        $zip->addFromString('_rels/.rels', self::rootRelsXml());
        $zip->addFromString('xl/workbook.xml', self::workbookXml($document['sheet']));
        $zip->addFromString('xl/_rels/workbook.xml.rels', self::workbookRelsXml());
        $zip->addFromString('xl/styles.xml', self::stylesXml());
        $zip->addFromString('xl/worksheets/sheet1.xml', $sheetXml);

        if ($hasLogo) {
            $zip->addFromString('xl/worksheets/_rels/sheet1.xml.rels', self::worksheetRelsXml());
            $zip->addFromString('xl/drawings/drawing1.xml', self::drawingXml($logoWidthEmu, $logoHeightEmu));
            $zip->addFromString('xl/drawings/_rels/drawing1.xml.rels', self::drawingRelsXml());
            $zip->addFromString('xl/media/image1.png', $logoBinary);
        }

        if (! $zip->close()) {
            @unlink($zipPath);

            throw new RuntimeException('Gagal menulis arsip XLSX.');
        }

        $contents = file_get_contents($zipPath);
        @unlink($zipPath);

        if ($contents === false) {
            throw new RuntimeException('Gagal membaca arsip XLSX.');
        }

        return $contents;
    }

    /**
     * @param  array<string, mixed>  $document
     */
    private static function worksheetXml(array $document, bool $hasLogo = false): string
    {
        $columns = array_values($document['columns']);
        $rows = $document['rows'] ?? [];
        $totals = $document['totals'] ?? null;
        $rowIndex = 0;
        $xmlRows = [];

        $addTextRow = static function (string $text, int $style, ?int $height = null) use (&$xmlRows, &$rowIndex): void {
            $rowIndex++;
            $heightAttr = $height !== null ? ' ht="'.$height.'" customHeight="1"' : '';
            $xmlRows[] = '<row r="'.$rowIndex.'"'.$heightAttr.'>'
                .self::inlineCell('A'.$rowIndex, $text, $style)
                .'</row>';
        };

        $addBlankRow = static function (?int $height = null) use (&$xmlRows, &$rowIndex): void {
            $rowIndex++;
            $heightAttr = $height !== null ? ' ht="'.$height.'" customHeight="1"' : '';
            $xmlRows[] = '<row r="'.$rowIndex.'"'.$heightAttr.'/>';
        };

        // Baris logo (jika aset tersedia).
        if ($hasLogo) {
            $addBlankRow(36);
        }

        // Kop laporan.
        $addTextRow((string) ($document['store_name'] ?? ''), self::STYLE_STORE_NAME, 20);

        if (($document['store_contact'] ?? '') !== '') {
            $addTextRow((string) $document['store_contact'], self::STYLE_META, 16);
        }

        $addTextRow((string) ($document['title'] ?? ''), self::STYLE_REPORT_TITLE, 20);
        $addTextRow('Periode '.($document['period'] ?? ''), self::STYLE_PERIOD, 18);
        $addTextRow(
            'Dicetak oleh: '.($document['printed_by'] ?? '').' · '.($document['printed_at'] ?? ''),
            self::STYLE_META,
            16,
        );

        if (($document['meta'] ?? '') !== '') {
            $addTextRow((string) $document['meta'], self::STYLE_META, 16);
        }

        $addBlankRow(6);

        // Header tabel.
        $headerRow = ++$rowIndex;
        $headerCells = '';

        foreach ($columns as $index => $column) {
            $type = (string) ($column['type'] ?? 'text');
            $style = in_array($type, ['currency', 'integer', 'percent'], true)
                ? self::STYLE_HEADER_RIGHT
                : self::STYLE_HEADER_LEFT;
            $headerCells .= self::inlineCell(
                self::columnLetter($index + 1).$headerRow,
                (string) $column['header'],
                $style,
            );
        }

        $xmlRows[] = '<row r="'.$headerRow.'" ht="22" customHeight="1">'.$headerCells.'</row>';

        // Baris data.
        foreach ($rows as $row) {
            $rowIndex++;
            $cellXml = '';

            foreach ($columns as $index => $column) {
                $cellXml .= self::dataCell(
                    self::columnLetter($index + 1).$rowIndex,
                    is_array($row) ? ($row[$index] ?? null) : null,
                    $column,
                    false,
                );
            }

            $xmlRows[] = '<row r="'.$rowIndex.'">'.$cellXml.'</row>';
        }

        $lastDataRow = $rowIndex;

        // Baris total.
        if ($totals !== null) {
            $rowIndex++;
            $cellXml = '';

            foreach ($columns as $index => $column) {
                $cellXml .= self::dataCell(
                    self::columnLetter($index + 1).$rowIndex,
                    $totals[$index] ?? null,
                    $column,
                    true,
                );
            }

            $xmlRows[] = '<row r="'.$rowIndex.'" ht="20" customHeight="1">'.$cellXml.'</row>';
        }

        // Catatan.
        $notes = array_values(array_filter(
            (array) ($document['notes'] ?? []),
            static fn (mixed $note): bool => is_string($note) && $note !== '',
        ));

        if ($notes !== []) {
            $addBlankRow(6);

            foreach ($notes as $note) {
                $addTextRow($note, self::STYLE_META, 16);
            }
        }

        // Tanda tangan.
        $signature = $document['signature'] ?? null;

        if (is_array($signature)) {
            $addBlankRow(6);
            $addTextRow((string) ($signature['label'] ?? 'Dibuat oleh,'), self::STYLE_SIGNATURE_LABEL, 16);
            $addBlankRow(14);
            $addTextRow((string) ($signature['name'] ?? ''), self::STYLE_SIGNATURE_NAME, 18);

            if (($signature['role'] ?? '') !== '') {
                $addTextRow((string) $signature['role'], self::STYLE_META, 16);
            }
        }

        if (($document['footer'] ?? '') !== '') {
            $addBlankRow(6);
            $addTextRow((string) $document['footer'], self::STYLE_META, 16);
        }

        $lastRow = max($rowIndex, $headerRow);
        $lastColumn = self::columnLetter(count($columns));
        $colsXml = '';

        foreach ($columns as $index => $column) {
            $width = (float) ($column['width'] ?? 18);
            $colsXml .= '<col min="'.($index + 1).'" max="'.($index + 1).'" width="'.$width.'" customWidth="1"/>';
        }

        $pane = '<pane ySplit="'.$headerRow.'" topLeftCell="A'.($headerRow + 1).'" activePane="bottomLeft" state="frozen"/>';
        $filter = $lastDataRow > $headerRow
            ? '<autoFilter ref="A'.$headerRow.':'.$lastColumn.$lastDataRow.'"/>'
            : '';
        $orientation = count($columns) > 3 ? 'landscape' : 'portrait';
        $drawing = $hasLogo ? '<drawing r:id="rId1"/>' : '';

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            .'<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'
            .'<dimension ref="A1:'.$lastColumn.$lastRow.'"/>'
            .'<sheetViews><sheetView tabSelected="1" workbookViewId="0">'.$pane.'</sheetView></sheetViews>'
            .'<sheetFormatPr defaultRowHeight="15"/>'
            .'<cols>'.$colsXml.'</cols>'
            .'<sheetData>'.implode('', $xmlRows).'</sheetData>'
            .$filter
            .'<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>'
            .'<pageSetup paperSize="9" orientation="'.$orientation.'" fitToWidth="1" fitToHeight="0"/>'
            .$drawing
            .'</worksheet>';
    }

    /**
     * @param  array{header: string, width?: int|float, type?: string}  $column
     */
    private static function dataCell(string $ref, mixed $cell, array $column, bool $total): string
    {
        $type = (string) ($column['type'] ?? 'text');
        $value = $cell;
        $emphasis = $total;

        if (is_array($cell) && array_key_exists('value', $cell)) {
            $value = $cell['value'];
            $type = (string) ($cell['type'] ?? $type);
            $emphasis = $emphasis || ! empty($cell['emphasis']);
        }

        $styles = $emphasis ? self::TOTAL_STYLES : self::DATA_STYLES;
        $style = $styles[$type] ?? $styles['text'];

        if (($value === null || $value === '') && $type !== 'text') {
            return self::inlineCell(
                $ref,
                '',
                $emphasis ? self::STYLE_TOTAL_TEXT : self::STYLE_TEXT,
            );
        }

        if ($type === 'date') {
            $serial = self::dateSerial((string) $value);

            if ($serial !== null) {
                return '<c r="'.$ref.'" s="'.$style.'"><v>'.$serial.'</v></c>';
            }

            return self::inlineCell($ref, (string) $value, $style);
        }

        if ($type === 'text' || ! is_numeric($value)) {
            return self::inlineCell($ref, (string) $value, $style);
        }

        if (in_array($type, ['currency', 'integer', 'percent'], true)) {
            return '<c r="'.$ref.'" s="'.$style.'"><v>'.self::formatNumber((float) $value).'</v></c>';
        }

        return self::inlineCell($ref, (string) $value, $style);
    }

    private static function inlineCell(string $ref, string $text, int $style): string
    {
        return '<c r="'.$ref.'" s="'.$style.'" t="inlineStr"><is><t xml:space="preserve">'
            .self::escape($text)
            .'</t></is></c>';
    }

    private static function formatNumber(float $value): string
    {
        $formatted = rtrim(rtrim(sprintf('%.10F', $value), '0'), '.');

        return $formatted === '' || $formatted === '-0' ? '0' : $formatted;
    }

    private static function dateSerial(string $value): ?int
    {
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value, new DateTimeZone('UTC'));

        if (! $date || $date->format('Y-m-d') !== $value) {
            return null;
        }

        return (int) round(((float) $date->format('U')) / 86400) + 25569;
    }

    private static function columnLetter(int $index): string
    {
        $letter = '';

        while ($index > 0) {
            $mod = ($index - 1) % 26;
            $letter = chr(65 + $mod).$letter;
            $index = intdiv($index - 1, 26);
        }

        return $letter;
    }

    private static function escape(string $value): string
    {
        $clean = preg_replace('/[^\x{0009}\x{000A}\x{000D}\x{0020}-\x{D7FF}\x{E000}-\x{FFFD}]/u', '', $value) ?? '';

        return htmlspecialchars($clean, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }

    private static function safeSheetName(string $name): string
    {
        $clean = trim((string) preg_replace('/[\\\\\/\?\*\[\]:]/', '', $name));

        if ($clean === '') {
            $clean = 'Sheet1';
        }

        return mb_substr($clean, 0, 31);
    }

    private static function worksheetRelsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>'
            .'</Relationships>';
    }

    private static function drawingRelsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>'
            .'</Relationships>';
    }

    private static function drawingXml(int $cx, int $cy): string
    {
        $colOff = 0;
        $rowOff = 8 * 9525;

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            .'<xdr:oneCellAnchor>'
            .'<xdr:from><xdr:col>0</xdr:col><xdr:colOff>'.$colOff.'</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>'.$rowOff.'</xdr:rowOff></xdr:from>'
            .'<xdr:ext cx="'.$cx.'" cy="'.$cy.'"/>'
            .'<xdr:pic>'
            .'<xdr:nvPicPr><xdr:cNvPr id="2" name="Logo BuildWise" descr="Logo BuildWise"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>'
            .'<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>'
            .'<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'.$cx.'" cy="'.$cy.'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>'
            .'</xdr:pic>'
            .'<xdr:clientData/>'
            .'</xdr:oneCellAnchor>'
            .'</xdr:wsDr>';
    }

    private static function contentTypesXml(bool $hasLogo = false): string
    {
        $pngDefault = $hasLogo
            ? '<Default Extension="png" ContentType="image/png"/>'
            : '';
        $drawingOverride = $hasLogo
            ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>'
            : '';

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            .'<Default Extension="xml" ContentType="application/xml"/>'
            .$pngDefault
            .'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            .'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            .'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            .$drawingOverride
            .'</Types>';
    }

    private static function rootRelsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            .'</Relationships>';
    }

    private static function workbookXml(string $sheetName): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            .'<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews>'
            .'<sheets><sheet name="'.self::escape(self::safeSheetName($sheetName)).'" sheetId="1" r:id="rId1"/></sheets>'
            .'</workbook>';
    }

    private static function workbookRelsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            .'<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
            .'</Relationships>';
    }

    private static function stylesXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            .'<numFmts count="3">'
            .'<numFmt numFmtId="164" formatCode="&quot;Rp&quot;#,##0;[Red]-&quot;Rp&quot;#,##0"/>'
            .'<numFmt numFmtId="165" formatCode="0.00&quot;%&quot;"/>'
            .'<numFmt numFmtId="166" formatCode="dd/mm/yyyy"/>'
            .'</numFmts>'
            .'<fonts count="7">'
            .'<font><sz val="11"/><color rgb="FF171427"/><name val="Calibri"/><family val="2"/></font>'
            .'<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>'
            .'<font><b/><sz val="11"/><color rgb="FF171427"/><name val="Calibri"/><family val="2"/></font>'
            .'<font><b/><sz val="16"/><color rgb="FF171427"/><name val="Calibri"/><family val="2"/></font>'
            .'<font><sz val="9"/><color rgb="FF666178"/><name val="Calibri"/><family val="2"/></font>'
            .'<font><b/><sz val="14"/><color rgb="FF7C4FF0"/><name val="Calibri"/><family val="2"/></font>'
            .'<font><b/><u/><sz val="11"/><color rgb="FF171427"/><name val="Calibri"/><family val="2"/></font>'
            .'</fonts>'
            .'<fills count="4">'
            .'<fill><patternFill patternType="none"/></fill>'
            .'<fill><patternFill patternType="gray125"/></fill>'
            .'<fill><patternFill patternType="solid"><fgColor rgb="FF171427"/><bgColor indexed="64"/></patternFill></fill>'
            .'<fill><patternFill patternType="solid"><fgColor rgb="FFEDE9FE"/><bgColor indexed="64"/></patternFill></fill>'
            .'</fills>'
            .'<borders count="2">'
            .'<border><left/><right/><top/><bottom/><diagonal/></border>'
            .'<border><left style="thin"><color rgb="FFE9E5F3"/></left><right style="thin"><color rgb="FFE9E5F3"/></right><top style="thin"><color rgb="FFE9E5F3"/></top><bottom style="thin"><color rgb="FFE9E5F3"/></bottom><diagonal/></border>'
            .'</borders>'
            .'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            .'<cellXfs count="18">'
            .'<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
            .'<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'
            .'<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
            .'<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'
            .'<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
            .'<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'
            .'<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'
            .'<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>'
            .'<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>'
            .'<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>'
            .'<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>'
            .'<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left"/></xf>'
            .'<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>'
            .'<xf numFmtId="164" fontId="2" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>'
            .'<xf numFmtId="3" fontId="2" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>'
            .'<xf numFmtId="165" fontId="2" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>'
            .'<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
            .'<xf numFmtId="0" fontId="6" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
            .'</cellXfs>'
            .'<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
            .'<dxfs count="0"/>'
            .'<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>'
            .'</styleSheet>';
    }
}
